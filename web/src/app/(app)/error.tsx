'use client';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="panel space-y-3">
      <h1>เปิดหน้านี้ไม่สำเร็จ</h1>
      <p>ระบบอ่านข้อมูลไม่ได้ในตอนนี้ ลองอีกครั้ง ถ้ายังไม่ได้ให้แจ้งผู้ดูแล</p>
      <button className="btn btn-main" onClick={reset}>ลองอีกครั้ง</button>
    </div>
  );
}
