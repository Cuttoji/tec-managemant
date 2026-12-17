'use client';

import { Archive, CircleAlert, PackageCheck, Wrench } from 'lucide-react';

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
    { label: 'ครุภัณฑ์ทั้งหมด', value: a.total, testId: 'dashboard-stat-total', icon: Archive, tone: 'bg-primary/10 text-primary' },
    { label: 'รอตรวจสอบ', value: a.needsReview, testId: 'dashboard-stat-needs-review', icon: CircleAlert, tone: 'bg-destructive/10 text-destructive' },
    { label: 'งานซ่อมที่เปิดอยู่', value: m.open + m.inProgress, testId: 'dashboard-stat-open-maintenance', icon: Wrench, tone: 'bg-amber-100 text-amber-700' },
    { label: 'งานซ่อมที่เสร็จแล้ว', value: m.completed + m.reviewed, testId: 'dashboard-stat-completed-maintenance', icon: PackageCheck, tone: 'bg-emerald-100 text-emerald-700' },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.label} className="overflow-hidden border-border/80 shadow-sm transition-transform hover:-translate-y-0.5">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="text-sm font-medium text-muted-foreground">{card.label}</CardTitle>
                <span className={`flex h-9 w-9 items-center justify-center rounded-full ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <p data-testid={card.testId} className="text-3xl font-semibold tracking-tight">
                {card.value.toLocaleString('th-TH')}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
