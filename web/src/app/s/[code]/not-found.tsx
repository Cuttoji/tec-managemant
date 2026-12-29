import { COMPANY } from '@/ui/company';

export default function BadLabel() {
  return (
    <main className="mx-auto max-w-md p-6 text-center">
      <h1>ฉลากนี้ใช้ไม่ได้แล้ว</h1>
      <p className="mt-2">โทรแจ้งซ่อมได้ที่ <a className="link" href="tel:038860278">{COMPANY.phone}</a></p>
    </main>
  );
}
