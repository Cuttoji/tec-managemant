'use client';

import { DataTable, type DataTableColumn } from '@/components/data-table/data-table';
import type { StockBalance } from '@/lib/types';
import { cn } from '@/lib/utils';

const KIND_LABEL: Record<StockBalance['part']['kind'], string> = {
  PART: 'อะไหล่',
  CONSUMABLE: 'วัสดุสิ้นเปลือง',
};

const LOCATION_LABEL: Record<StockBalance['location']['type'], string> = {
  CENTRAL: 'คลังกลาง',
  TECHNICIAN: 'ของช่าง',
};

export function StockBalancesTable({ balances }: { balances: StockBalance[] }) {
  const columns: DataTableColumn<StockBalance>[] = [
    {
      key: 'part',
      header: 'วัสดุ/อะไหล่',
      render: (balance) => (
        <div className="flex flex-col">
          <span className="font-medium">{balance.part.name}</span>
          <span className="font-mono text-xs text-muted-foreground">{balance.part.code}</span>
        </div>
      ),
    },
    {
      key: 'kind',
      header: 'ประเภท',
      render: (balance) => KIND_LABEL[balance.part.kind],
    },
    {
      key: 'location',
      header: 'ที่เก็บ',
      render: (balance) => (
        <div className="flex flex-col">
          <span>{balance.location.name}</span>
          <span className="text-xs text-muted-foreground">
            {LOCATION_LABEL[balance.location.type]}
          </span>
        </div>
      ),
    },
    {
      key: 'qty',
      header: 'คงเหลือ',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (balance) => (
        <span className="font-medium tabular-nums">
          {balance.qty.toLocaleString('th-TH')} {balance.part.unit}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'สถานะ',
      render: (balance) => (
        <span
          className={cn(
            'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
            balance.isLow
              ? 'bg-destructive/10 text-destructive'
              : 'bg-primary/10 text-primary',
          )}
        >
          {balance.isLow ? 'ใกล้หมด' : 'ปกติ'}
        </span>
      ),
    },
  ];

  return (
    <DataTable<StockBalance>
      testId="stock-balances-table"
      rowTestId="stock-balance-row"
      columns={columns}
      rows={balances}
      getRowId={(balance) => balance.id}
    />
  );
}
