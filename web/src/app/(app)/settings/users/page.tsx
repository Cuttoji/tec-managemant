import type { User } from '@prisma/client';
import type { Metadata } from 'next';

import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { ActionForm, Check, Field, Modal, Select, Submit } from '@/ui/form';
import { PageHead } from '@/ui/parts';

import { createUser, resetPassword, updateUser } from '../actions';
import { SettingsTabs } from '../tabs';

export const metadata: Metadata = { title: 'ผู้ใช้' };

const ROLES = { TECHNICIAN: 'ช่าง', ADMIN: 'ผู้ดูแล' };
const EXTRA = { canEditAssets: 'แก้ข้อมูลครุภัณฑ์', canManageLocations: 'จัดการสถานที่', canManageStock: 'จัดการสต็อก' } as const;

function UserFields({ user }: { user?: User }) {
  return (
    <>
      <Field label="ชื่อ" name="name" defaultValue={user?.name} maxLength={100} required />
      <Field label="อีเมล" name="email" type="email" defaultValue={user?.email} autoComplete="off" required />
      <Select label="บทบาท" name="role" options={ROLES} defaultValue={user?.role ?? 'TECHNICIAN'} required />
      <fieldset>
        <legend className="mb-1 text-sm font-medium">สิทธิ์เพิ่มของช่าง (ผู้ดูแลทำได้ทุกอย่างอยู่แล้ว)</legend>
        {Object.entries(EXTRA).map(([name, label]) => (
          <Check key={name} name={name} label={label} defaultChecked={user?.[name as keyof typeof EXTRA]} />
        ))}
      </fieldset>
    </>
  );
}

export default async function UsersPage() {
  const me = await requireUser('admin');
  const users = await db.user.findMany({ orderBy: [{ isActive: 'desc' }, { name: 'asc' }] });
  return (
    <>
      <PageHead title="ตั้งค่า">
        <Modal button="เพิ่มผู้ใช้" title="เพิ่มผู้ใช้" className="btn btn-main">
          <ActionForm action={createUser}>
            <UserFields />
            <Field label="รหัสผ่านเริ่มต้น" name="password" type="password" autoComplete="new-password" minLength={10} hint="อย่างน้อย 10 ตัวอักษร" required />
            <Submit>เพิ่มผู้ใช้</Submit>
          </ActionForm>
        </Modal>
      </PageHead>
      <SettingsTabs current="users" />
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>ชื่อ</th><th>อีเมล</th><th>บทบาท</th><th>สิทธิ์เพิ่ม</th><th>สถานะ</th><th><span className="sr-only">จัดการ</span></th></tr></thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className={user.isActive ? '' : 'text-faint'}>
                <td className="font-medium">{user.name}</td>
                <td>{user.email}</td>
                <td>{ROLES[user.role as keyof typeof ROLES]}</td>
                <td>{user.role === 'ADMIN' ? 'ทั้งหมด' : Object.entries(EXTRA).filter(([k]) => user[k as keyof typeof EXTRA]).map(([, v]) => v).join(', ') || '-'}</td>
                <td>{user.isActive ? 'ใช้งาน' : 'ปิดแล้ว'}</td>
                <td>
                  <div className="flex justify-end gap-2">
                    <Modal button="แก้ไข" title={`แก้ไข ${user.name}`} className="btn btn-small">
                      <ActionForm action={updateUser}>
                        <input type="hidden" name="id" value={user.id} />
                        <UserFields user={user} />
                        <Check name="isActive" label="เปิดให้เข้าใช้งาน" defaultChecked={user.isActive} hint={user.id === me.id ? 'ปิดบัญชีของตัวเองไม่ได้' : undefined} />
                        <Submit>บันทึก</Submit>
                      </ActionForm>
                    </Modal>
                    <Modal button="ตั้งรหัสผ่าน" title={`ตั้งรหัสผ่านใหม่ให้ ${user.name}`} className="btn btn-small">
                      <ActionForm action={resetPassword}>
                        <input type="hidden" name="id" value={user.id} />
                        <Field label="รหัสผ่านใหม่" name="password" type="password" autoComplete="new-password" minLength={10} hint="อย่างน้อย 10 ตัวอักษร ผู้ใช้จะถูกออกจากระบบทุกเครื่อง" required />
                        <Submit>ตั้งรหัสผ่าน</Submit>
                      </ActionForm>
                    </Modal>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
