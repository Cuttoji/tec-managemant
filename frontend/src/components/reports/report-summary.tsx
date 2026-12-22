'use client';

import { Printer, Download } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { useReportSummary } from '@/hooks/useReports';
import type { ReportSummary } from '@/lib/types';

function StatRow({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex items-center justify-between py-2 first:pt-0 last:pb-0">
      <span className="text-muted-foreground text-sm">{label}</span>
      <strong className="text-lg tabular-nums">{String(value)}</strong>
    </div>
  )
}

/** สร้าง CSV string จากข้อมูลสรุปรายงาน */
function toCsv(data: ReportSummary): string {
  const rows: string[][] = [
    ['หมวดหมู่', 'รายการ', 'ค่า'],
    ['ครุภัณฑ์', 'ทั้งหมด', String(data.assets.total)],
    ['ครุภัณฑ์', 'รอตรวจสอบ', String(data.assets.needsReview)],
    ['ครุภัณฑ์', 'ใช้งานอยู่', String(data.assets.active)],
    ['ครุภัณฑ์', 'ปลดระวาง', String(data.assets.retired)],
    ['งานซ่อม', 'เปิดงาน', String(data.maintenance.open)],
    ['งานซ่อม', 'กำลังดำเนินการ', String(data.maintenance.inProgress)],
    ['งานซ่อม', 'เสร็จสิ้น', String(data.maintenance.completed)],
    ['งานซ่อม', 'ตรวจรับแล้ว', String(data.maintenance.reviewed)],
    ['สต็อก', 'จำนวนวัสดุ/อะไหล่ทั้งหมด', String(data.stock.totalParts)],
    ['สต็อก', 'จำนวนต่ำกว่าเกณฑ์', String(data.stock.lowStockCount)],
    ['เครื่องยืม', 'ทั้งหมด', String(data.loaner.total)],
    ['เครื่องยืม', 'ยืมอยู่', String(data.loaner.loaned)],
    ['เครื่องยืม', 'คืนแล้ว', String(data.loaner.returned)],
    ['เครื่องยืม', 'เกินกำหนดคืน', String(data.loaner.overdue)],
    ['ระบบ', 'วันที่สร้างรายงาน', data.generatedAt],
  ];
  return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
}

export function reportFilename(): string {
  const now = new Date();
  const d = now.toISOString().slice(0, 10).replace(/-/g, '');
  return `tec-manage-report-${d}.csv`;
}

export function exportReportCsv(data: ReportSummary): void {
  const csv = toCsv(data);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = reportFilename();
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ReportSummary() {
  const { data, error, isLoading } = useReportSummary();

  if (error) {
    return (
      <ErrorState
        title="ไม่สามารถสร้างรายงานได้"
        description={error instanceof Error ? error.message : undefined}
      />
    );
  }
  if (isLoading) {
    return <LoadingState label="กำลังสรุปรายงาน..." />;
  }
  if (!data) {
    return <EmptyState title="ไม่มีข้อมูลรายงาน" />;
  }

  const a = data.assets;
  const m = data.maintenance;
  const s = data.stock;
  const l = data.loaner;

  return (
    <div className="space-y-6 print:text-black" data-testid="report-summary">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <p className="text-sm text-muted-foreground">ข้อมูล ณ วันที่ปัจจุบัน</p>
          <p className="font-medium">
            {new Intl.DateTimeFormat('th-TH', { dateStyle: 'long' }).format(new Date(data.generatedAt))}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            data-testid="report-export-csv"
            onClick={() => exportReportCsv(data)}
          >
            <Download />
            ส่งออก CSV
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer />
            พิมพ์รายงาน
          </Button>
        </div>
      </div>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>สรุปสถานะครุภัณฑ์</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border">
              <StatRow label="ครุภัณฑ์ทั้งหมด" value={a.total} />
              <StatRow label="รอตรวจสอบ" value={a.needsReview} />
              <StatRow label="ใช้งานอยู่" value={a.active} />
              <StatRow label="ปลดระวาง" value={a.retired} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>สรุปงานซ่อมบำรุง</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border">
              <StatRow label="เปิดงาน" value={m.open} />
              <StatRow label="กำลังดำเนินการ" value={m.inProgress} />
              <StatRow label="เสร็จสิ้น" value={m.completed} />
              <StatRow label="ตรวจรับแล้ว" value={m.reviewed} />
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>สรุปสต็อก</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border">
              <StatRow label="จำนวนวัสดุ/อะไหล่ทั้งหมด" value={s.totalParts} />
              <StatRow label="จำนวนต่ำกว่าเกณฑ์" value={s.lowStockCount} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>สรุปเครื่องยืม</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border">
              <StatRow label="รายการยืมทั้งหมด" value={l.total} />
              <StatRow label="ยืมอยู่" value={l.loaned} />
              <StatRow label="คืนแล้ว" value={l.returned} />
              <StatRow label="เกินกำหนดคืน" value={l.overdue} />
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
            <p className="mt-1 text-2xl font-semibold">
              {(m.open + m.inProgress).toLocaleString('th-TH')}
            </p>
          </div>
          <div className="border-l-2 border-primary/60 pl-4">
            <p className="text-sm text-muted-foreground">งานที่ปิดแล้ว</p>
            <p className="mt-1 text-2xl font-semibold">
              {(m.completed + m.reviewed).toLocaleString('th-TH')}
            </p>
          </div>
          <div className="border-l-2 border-primary/30 pl-4">
            <p className="text-sm text-muted-foreground">ครุภัณฑ์รอตรวจสอบ</p>
            <p className="mt-1 text-2xl font-semibold">
              {a.needsReview.toLocaleString('th-TH')}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
