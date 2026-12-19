'use client';

import { DataTable, type DataTableColumn } from '@/components/data-table/data-table';
import { Button } from '@/components/ui/button';
import type { ClaimRecord, ClaimStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

const STATUS_LABEL: Record<ClaimStatus, string> = {
  PENDING: 'รอดำเนินการ',
  RECEIVED: 'รับแล้ว',
  REJECTED: 'ตีกลับ',
};

const STATUS_CLASS: Record<ClaimStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-700',
  RECEIVED: 'bg-primary/10 text-primary',
  REJECTED: 'bg-destructive/10 text-destructive',
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('th-TH', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function ClaimTable({
  claims,
  canManage,
  onReceive,
  onReject,
}: {
  claims: ClaimRecord[];
  /** permission: stock:manage */
  canManage: boolean;
  onReceive: (claim: ClaimRecord) => void;
  onReject: (claim: ClaimRecord) => void;
}) {
  const columns: DataTableColumn<ClaimRecord>[] = [
    {
      key: 'claimNo',
      header: 'เลขที่เคลม',
      render: (claim) => <span className="font-mono text-xs">{claim.claimNo}</span>,
    },
    {
      key: 'supplierName',
      header: 'ผู้ขาย',
      render: (claim) => claim.supplierName,
    },
    {
      key: 'part',
      header: 'อะไหล่',
      render: (claim) => (
        <div className="flex flex-col">
          <span className="font-medium">{claim.part.name}</span>
          <span className="font-mono text-xs text-muted-foreground">{claim.part.code}</span>
        </div>
      ),
    },
    {
      key: 'qty',
      header: 'จำนวน',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (claim) => <span className="tabular-nums">{claim.qty.toLocaleString('th-TH')}</span>,
    },
    {
      key: 'sentAt',
      header: 'วันที่ส่ง',
      render: (claim) => <span className="whitespace-nowrap">{formatDate(claim.sentAt)}</span>,
    },
    {
      key: 'status',
      header: 'สถานะ',
      render: (claim) => (
        <span
          className={cn(
            'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
            STATUS_CLASS[claim.status],
          )}
        >
          {STATUS_LABEL[claim.status] ?? claim.status}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (claim) =>
        canManage && claim.status === 'PENDING' ? (
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              data-testid="claim-receive-button"
              onClick={() => onReceive(claim)}
            >
              รับของ
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="claim-reject-button"
              onClick={() => onReject(claim)}
            >
              ตีกลับ
            </Button>
          </div>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <DataTable<ClaimRecord>
      testId="claim-table"
      rowTestId="claim-row"
      columns={columns}
      rows={claims}
      getRowId={(claim) => claim.id}
    />
  );
}
