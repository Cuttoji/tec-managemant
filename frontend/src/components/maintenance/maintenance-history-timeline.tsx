'use client';

import type { MaintenanceHistoryEntry } from '@/lib/types';

const ACTION_LABELS: Record<string, string> = {
  'maintenance.create': 'เปิดใบงาน',
  'maintenance.claim': 'รับงาน',
  'maintenance.complete': 'ปิดงาน',
  'maintenance.review': 'ตรวจรับงาน',
  'maintenance.edit_details': 'แก้ไขรายละเอียด',
  'maintenance.component.add': 'เพิ่มรายการอะไหล่',
  'maintenance.image.add': 'เพิ่มรูปภาพ',
  'maintenance.image.delete': 'ลบรูปภาพ',
};

function formatTimestamp(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('th-TH');
}

export function MaintenanceHistoryTimeline({
  items,
  isLoading,
  hasError,
}: {
  items: MaintenanceHistoryEntry[];
  isLoading: boolean;
  hasError: boolean;
}) {
  return (
    <section data-testid="maintenance-history-timeline">
      {isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">กำลังโหลดประวัติ...</p>
      ) : hasError ? (
        <p role="alert" className="text-sm text-destructive">โหลดประวัติไม่สำเร็จ</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">ยังไม่มีประวัติการดำเนินการ</p>
      ) : (
        <ol className="relative ml-2 space-y-5 border-l border-border pl-5">
          {items.map((item) => (
            <li key={item.id} data-testid="maintenance-history-item" className="relative">
              <span className="absolute -left-[1.65rem] top-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
              <p className="text-sm font-medium">{ACTION_LABELS[item.action] ?? item.action}</p>
              <p className="text-xs text-muted-foreground">
                {item.user?.name ?? 'ระบบ'} · {formatTimestamp(item.createdAt)}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
