import { DashboardStats } from '@/components/dashboard/dashboard-stats';

export const metadata = { title: 'แดชบอร์ด' };

export default function DashboardPage() {
  return (
    <div data-testid="dashboard-page" className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">แดชบอร์ด</h1>
        <p className="text-muted-foreground">ภาพรวมครุภัณฑ์และงานซ่อมบำรุง</p>
      </div>
      <DashboardStats />
    </div>
  );
}
