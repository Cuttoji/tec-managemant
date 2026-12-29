import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { getUser } from '@/lib/auth';
import { COMPANY, Logo } from '@/ui/company';
import { ActionForm, Field, Submit } from '@/ui/form';

import { login } from './actions';

export const metadata: Metadata = { title: 'เข้าสู่ระบบ' };

export default async function LoginPage() {
  if (await getUser()) redirect('/');
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="panel w-full max-w-sm">
        <Logo />
        <h1 className="mt-3">เข้าสู่ระบบ</h1>
        <p className="note mb-5">ระบบงานซ่อมและเครื่องเช่าของ{COMPANY.name}</p>
        <ActionForm action={login}>
          <Field label="อีเมล" name="email" type="email" autoComplete="username" required autoFocus />
          <Field label="รหัสผ่าน" name="password" type="password" autoComplete="current-password" required />
          <Submit className="btn btn-main w-full">เข้าสู่ระบบ</Submit>
        </ActionForm>
        <p className="note mt-4">ลืมรหัสผ่าน แจ้งผู้ดูแลให้ตั้งรหัสใหม่</p>
      </div>
    </main>
  );
}
