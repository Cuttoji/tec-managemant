'use client';

import { useRouter } from 'next/navigation';

import { DataTable, type DataTableColumn } from '@/components/data-table/data-table';
import type { MaintenanceFull, MaintenanceStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

export const MAINTENANCE_STATUS_LABELS: Record<MaintenanceStatus, string> = {
  OPEN: 'เปิดงาน',
  IN_PROGRESS: 'กำลังซ่อม',
  COMPLETED: 'ปิดงานแล้ว',
  REVIEWED: 'ตรวจสอบแล้ว',
};

export const MAINTENANCE_STATUS_OPTIONS: { value: MaintenanceStatus; label: string }[] = (
  Object.keys(MAINTENANCE_STATUS_LABELS) as MaintenanceStatus[]
).map((value) => ({ value, label: MAINTENANCE_STATUS_LABELS[value] }));

const STATUS_BADGE_CLASS: Record<MaintenanceStatus, string> = {
  OPEN: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  IN_PROGRESS: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  COMPLETED: 'bg-primary/10 text-foreground',
  REVIEWED: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
};

export function MaintenanceStatusBadge({ status }: { status: MaintenanceStatus }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
        STATUS_BADGE_CLASS[status],
      )}
    >
      {MAINTENANCE_STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MaintenanceTable({ items }: { items: MaintenanceFull[] }) {
  const router = useRouter();

  const columns: DataTableColumn<MaintenanceFull>[] = [
    {
      key: 'id',
      header: 'งาน#',
      render: (log) => <span className="font-medium">#{log.id}</span>,
    },
    {
      key: 'asset',
      header: 'ครุภัณฑ์',
      render: (log) =>
        log.asset ? (
          <div className="flex flex-col">
            <span className="font-medium">{log.asset.assetTag ?? '—'}</span>
            <span className="text-xs text-muted-foreground">
              {log.asset.model ?? log.asset.type}
            </span>
          </div>
        ) : (
          '—'
        ),
    },
    {
      key: 'issueDetails',
      header: 'อาการ',
      render: (log) => (
        <span className="block max-w-[240px] truncate" title={log.issueDetails ?? undefined}>
          {log.issueDetails ?? '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'สถานะ',
      render: (log) => <MaintenanceStatusBadge status={log.status} />,
    },
    {
      key: 'technician',
      header: 'ช่างผู้รับ',
      render: (log) => log.technician?.name ?? '—',
    },
    {
      key: 'createdAt',
      header: 'วันที่แจ้ง',
      render: (log) => formatDateTime(log.createdAt),
    },
  ];

  return (
    <DataTable<MaintenanceFull>
      testId="maintenance-table"
      rowTestId="maintenance-row"
      columns={columns}
      rows={items}
      getRowId={(log) => log.id}
      onRowClick={(log) => router.push(`/maintenance/${log.id}`)}
    />
  );
}
