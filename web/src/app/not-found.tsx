import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="panel max-w-md space-y-3">
        <h1>ไม่พบหน้านี้</h1>
        <p>รายการนี้อาจถูกลบไปแล้ว หรือที่อยู่ไม่ถูกต้อง</p>
        <Link className="btn btn-main" href="/">กลับหน้าแรก</Link>
      </div>
    </main>
  );
}
