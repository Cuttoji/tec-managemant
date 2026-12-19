import { DashboardStats } from '@/components/dashboard/dashboard-stats';
import { LowStockBanner } from '@/components/dashboard/low-stock-banner';

export const metadata = { title: 'แดชบอร์ด' };

export default function DashboardPage() {
  return (
    <div data-testid="dashboard-page" className="space-y-6">
      <div className="rounded-2xl border border-border/70 bg-card px-5 py-5 shadow-sm sm:px-7">
        <p className="mb-1 text-xs font-medium text-primary">ภาพรวมวันนี้</p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">แดชบอร์ด</h1>
        <p className="mt-1 text-sm text-muted-foreground">ภาพรวมครุภัณฑ์และงานซ่อมบำรุง</p>
      </div>
      <LowStockBanner />
      <DashboardStats />
    </div>
  );
}
