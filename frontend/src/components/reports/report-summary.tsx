'use client';

import { Printer } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { useAssetStats, useMaintenanceStats } from '@/hooks/useStats';

export function ReportSummary() {
  const assets = useAssetStats();
  const maintenance = useMaintenanceStats();

  if (assets.error || maintenance.error) {
    return <ErrorState title="ไม่สามารถสร้างรายงานได้" description="กรุณาลองโหลดข้อมูลอีกครั้ง" />;
  }

  if (assets.isLoading || maintenance.isLoading) {
    return <LoadingState label="กำลังสรุปรายงาน..." />;
  }

  if (!assets.data || !maintenance.data) {
    return <EmptyState title="ไม่มีข้อมูลรายงาน" />;
  }

  const asset = assets.data;
  const work = maintenance.data;
  const assetRows = [
    ['ครุภัณฑ์ทั้งหมด', asset.total],
    ['รอตรวจสอบ', asset.needsReview],
    ['ใช้งานอยู่', asset.active],
    ['ปลดระวาง', asset.retired],
  ] as const;
  const maintenanceRows = [
    ['เปิดงาน', work.open],
    ['กำลังดำเนินการ', work.inProgress],
    ['เสร็จสิ้น', work.completed],
    ['ตรวจรับแล้ว', work.reviewed],
  ] as const;

  return (
    <div className="space-y-6 print:text-black" data-testid="report-summary">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <p className="text-sm text-muted-foreground">ข้อมูล ณ วันที่ปัจจุบัน</p>
          <p className="font-medium">{new Intl.DateTimeFormat('th-TH', { dateStyle: 'long' }).format(new Date())}</p>
        </div>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer />
          พิมพ์รายงาน
        </Button>
      </div>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>สรุปสถานะครุภัณฑ์</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border">
              {assetRows.map(([label, value]) => (
                <div key={label} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                  <span className="text-muted-foreground">{label}</span>
                  <strong className="text-lg tabular-nums">{value.toLocaleString('th-TH')}</strong>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>สรุปงานซ่อมบำรุง</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border">
              {maintenanceRows.map(([label, value]) => (
                <div key={label} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                  <span className="text-muted-foreground">{label}</span>
                  <strong className="text-lg tabular-nums">{value.toLocaleString('th-TH')}</strong>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>ภาพรวมการดำเนินงาน</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="border-l-2 border-primary pl-4">
            <p className="text-sm text-muted-foreground">งานที่ต้องดูแล</p>
            <p className="mt-1 text-2xl font-semibold">{(work.open + work.inProgress).toLocaleString('th-TH')}</p>
          </div>
          <div className="border-l-2 border-primary/60 pl-4">
            <p className="text-sm text-muted-foreground">งานที่ปิดแล้ว</p>
            <p className="mt-1 text-2xl font-semibold">{(work.completed + work.reviewed).toLocaleString('th-TH')}</p>
          </div>
          <div className="border-l-2 border-primary/30 pl-4">
            <p className="text-sm text-muted-foreground">ครุภัณฑ์รอตรวจสอบ</p>
            <p className="mt-1 text-2xl font-semibold">{asset.needsReview.toLocaleString('th-TH')}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
