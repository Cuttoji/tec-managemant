import { EmptyState } from '@/components/shared/states';

/** หน้า placeholder สำหรับโมดูลที่ยังไม่ทำฟีเจอร์เต็ม (M0) */
export function PagePlaceholder({
  title,
  description,
  testId,
}: {
  title: string;
  description: string;
  testId: string;
}) {
  return (
    <div data-testid={testId} className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-muted-foreground">{description}</p>
      </div>
      <EmptyState
        title="ยังไม่มีข้อมูล"
        description="ฟีเจอร์ของหน้านี้จะพร้อมใช้งานในเฟสถัดไป"
      />
    </div>
  );
}
