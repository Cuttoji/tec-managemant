'use client';

import { DataTable, type DataTableColumn } from '@/components/data-table/data-table';
import type { StockMovement, StockMovementType } from '@/lib/types';
import { cn } from '@/lib/utils';

const TYPE_LABEL: Record<StockMovementType, string> = {
  RECEIVE: 'รับเข้า',
  TRANSFER_OUT: 'โอนออก',
  TRANSFER_IN: 'โอนเข้า',
  ADJUST: 'ปรับยอด',
  JOB_USE: 'ใช้ในงานซ่อม',
  JOB_RETURN: 'คืนจากงานซ่อม',
  CLAIM_RECEIVE: 'รับจากเคลม',
};

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('th-TH', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function StockMovementsTable({ movements }: { movements: StockMovement[] }) {
  const columns: DataTableColumn<StockMovement>[] = [
    {
      key: 'createdAt',
      header: 'วันที่',
      render: (movement) => (
        <span className="whitespace-nowrap text-xs">{formatDateTime(movement.createdAt)}</span>
      ),
    },
    {
      key: 'type',
      header: 'ประเภท',
      render: (movement) => TYPE_LABEL[movement.type] ?? movement.type,
    },
    {
      key: 'part',
      header: 'วัสดุ/อะไหล่',
      render: (movement) => (
        <div className="flex flex-col">
          <span className="font-medium">{movement.part.name}</span>
          <span className="font-mono text-xs text-muted-foreground">{movement.part.code}</span>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'ที่เก็บ',
      render: (movement) => movement.location.name,
    },
    {
      key: 'qty',
      header: 'เปลี่ยนแปลง',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (movement) => (
        <span
          className={cn(
            'font-medium tabular-nums',
            movement.qty > 0 ? 'text-emerald-600' : 'text-destructive',
          )}
        >
          {movement.qty > 0 ? `+${movement.qty.toLocaleString('th-TH')}` : movement.qty.toLocaleString('th-TH')}
        </span>
      ),
    },
    {
      key: 'balanceAfter',
      header: 'คงเหลือ',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (movement) => (
        <span className="tabular-nums">{movement.balanceAfter.toLocaleString('th-TH')}</span>
      ),
    },
    {
      key: 'user',
      header: 'โดย',
      render: (movement) => movement.createdByUser?.name ?? '—',
    },
    {
      key: 'reason',
      header: 'หมายเหตุ',
      render: (movement) => movement.reason ?? '—',
    },
  ];

  return (
    <DataTable<StockMovement>
      testId="stock-movements-table"
      rowTestId="stock-movement-row"
      columns={columns}
      rows={movements}
      getRowId={(movement) => movement.id}
    />
  );
}
