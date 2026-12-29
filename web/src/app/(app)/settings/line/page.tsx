import type { Metadata } from 'next';

import { requireUser } from '@/lib/auth';
import { showTime } from '@/lib/dates';
import { db } from '@/lib/db';
import { lineReady } from '@/lib/line';
import { appUrl } from '@/lib/urls';
import { ActionForm, Submit } from '@/ui/form';
import { Empty, PageHead } from '@/ui/parts';

import { setLineGroup, testLine } from '../actions';
import { SettingsTabs } from '../tabs';

export const metadata: Metadata = { title: 'แจ้งเตือน LINE' };

export default async function LinePage() {
  await requireUser('admin');
  const [groups, messages] = await Promise.all([
    db.lineGroup.findMany({ orderBy: { createdAt: 'asc' } }),
    db.notification.findMany({ orderBy: { id: 'desc' }, take: 20 }),
  ]);
  const ready = lineReady();
  const webhook = `${appUrl() || 'https://ที่อยู่เว็บของร้าน'}/api/line/webhook`;
  return (
    <>
      <PageHead title="ตั้งค่า">
        {ready ? <ActionForm action={testLine} className=""><Submit className="btn">ส่งข้อความทดสอบ</Submit></ActionForm> : null}
      </PageHead>
      <SettingsTabs current="line" />
      <div className="space-y-6">
        {!ready ? (
          <section className="panel">
            <h2>เริ่มใช้แจ้งเตือน LINE</h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>สร้าง LINE Official Account ใหม่สำหรับพนักงานเท่านั้น อย่าใช้ @rayongoa ที่ลูกค้าเพิ่มเพื่อนไว้</li>
              <li>เปิด Messaging API แล้วเปิด “Allow bot to join group chats” ใน LINE Developers Console</li>
              <li>ใส่ LINE_CHANNEL_TOKEN และ LINE_CHANNEL_SECRET ในไฟล์ .env ของเครื่องที่ติดตั้งระบบ แล้วเปิดระบบใหม่</li>
              <li>ตั้ง Webhook URL เป็น <b className="break-all">{webhook}</b> ที่อยู่นี้ต้องเปิดจากอินเทอร์เน็ตได้</li>
              <li>เชิญบัญชีเข้ากลุ่ม LINE ของพนักงาน แล้วกลับมาเปิดกลุ่มที่หน้านี้</li>
            </ol>
          </section>
        ) : null}
        <section>
          <h2 className="mb-2">กลุ่มที่รับแจ้งเตือน</h2>
          {groups.length === 0 ? <Empty>ยังไม่มีกลุ่ม เชิญบัญชี LINE ของระบบเข้ากลุ่มพนักงาน แล้วกลุ่มจะขึ้นที่นี่</Empty> : (
            <ul className="panel divide-y">
              {groups.map((group) => (
                <li key={group.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                  <span>กลุ่มลงท้าย {group.id.slice(-6)} <span className="note">เข้ามาเมื่อ {showTime(group.createdAt)}</span></span>
                  <ActionForm action={setLineGroup} className="">
                    <input type="hidden" name="id" value={group.id} />
                    <input type="hidden" name="isActive" value={String(!group.isActive)} />
                    <Submit className={group.isActive ? 'btn' : 'btn btn-main'}>{group.isActive ? 'ปิดแจ้งเตือน' : 'เปิดแจ้งเตือน'}</Submit>
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
          <p className="note mt-2">LINE นับโควตาข้อความตามจำนวนคนในกลุ่ม กลุ่ม 5 คนส่งหนึ่งครั้งนับเป็น 5 ข้อความ</p>
        </section>
        <section>
          <h2 className="mb-2">ข้อความล่าสุด</h2>
          {messages.length === 0 ? <Empty>ยังไม่มีข้อความ</Empty> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>เวลา</th><th>ข้อความ</th><th>ผล</th></tr></thead>
                <tbody>
                  {messages.map((m) => (
                    <tr key={m.id}>
                      <td className="whitespace-nowrap">{showTime(m.createdAt)}</td>
                      <td className="whitespace-pre-line">{m.text}</td>
                      <td>{m.sentAt ? 'ส่งแล้ว' : m.lastError ? `ยังไม่สำเร็จ ${m.lastError}` : 'รอส่ง'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
