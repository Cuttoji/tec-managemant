'use client';

import { DataTable, type DataTableColumn } from '@/components/data-table/data-table';
import type { ImportLog } from '@/lib/types';

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
}

/** นับจำนวนอุปกรณ์จาก `parsed` (JSON string) แบบปลอดภัย */
export function parsedDeviceCount(parsed: string | null): number {
  if (!parsed) return 0;
  try {
    const data = JSON.parse(parsed) as { devices?: unknown[] };
    return Array.isArray(data.devices) ? data.devices.length : 0;
  } catch {
    return 0;
  }
}

export function ImportLogTable({ logs }: { logs: ImportLog[] }) {
  const columns: DataTableColumn<ImportLog>[] = [
    {
      key: 'filename',
      header: 'ไฟล์',
      render: (log) => <span className="font-medium">{log.filename}</span>,
    },
    {
      key: 'devices',
      header: 'อุปกรณ์ที่พบ',
      render: (log) => parsedDeviceCount(log.parsed),
    },
    {
      key: 'unmatchedCount',
      header: 'จับคู่ไม่ได้',
      render: (log) => log.unmatchedCount,
    },
    {
      key: 'createdAt',
      header: 'วันที่นำเข้า',
      render: (log) => formatDateTime(log.createdAt),
    },
  ];

  return (
    <DataTable<ImportLog>
      testId="import-log-table"
      rowTestId="import-log-row"
      columns={columns}
      rows={logs}
      getRowId={(log) => String(log.id)}
    />
  );
}
