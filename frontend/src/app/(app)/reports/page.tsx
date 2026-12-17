import { ReportSummary } from '@/components/reports/report-summary';

export const metadata = { title: 'สรุปรายงาน' };

export default function ReportsPage() {
  return (
    <div data-testid="reports-page" className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">สรุปรายงาน</h1>
        <p className="text-muted-foreground">ภาพรวมครุภัณฑ์และงานซ่อมบำรุงสำหรับตรวจสอบปัจจุบัน</p>
      </div>
      <ReportSummary />
    </div>
  );
}
