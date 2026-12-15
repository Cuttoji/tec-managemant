'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { useAssetStats, useMaintenanceStats } from '@/hooks/useStats';

export function DashboardStats() {
  const assets = useAssetStats();
  const maintenance = useMaintenanceStats();

  if (assets.error || maintenance.error) {
    return (
      <ErrorState
        title="โหลดสถิติไม่สำเร็จ"
        description="กรุณาลองใหม่อีกครั้ง"
      />
    );
  }

  if (assets.isLoading || maintenance.isLoading || !assets.data || !maintenance.data) {
    return <LoadingState label="กำลังโหลดสถิติ..." />;
  }

  const a = assets.data;
  const m = maintenance.data;

  const cards = [
    { label: 'ครุภัณฑ์ทั้งหมด', value: a.total, testId: 'dashboard-stat-total' },
    { label: 'รอตรวจสอบ', value: a.needsReview, testId: 'dashboard-stat-needs-review' },
    {
      label: 'งานซ่อมที่เปิดอยู่',
      value: m.open + m.inProgress,
      testId: 'dashboard-stat-open-maintenance',
    },
    {
      label: 'งานซ่อมที่เสร็จแล้ว',
      value: m.completed + m.reviewed,
      testId: 'dashboard-stat-completed-maintenance',
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.label}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {card.label}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p data-testid={card.testId} className="text-2xl font-semibold">
              {card.value}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
