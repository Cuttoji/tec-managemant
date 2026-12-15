'use client';

import { Ban } from 'lucide-react';

import { DataTable, type DataTableColumn } from '@/components/data-table/data-table';
import { Button } from '@/components/ui/button';
import type { ApiToken } from '@/lib/types';
import { cn } from '@/lib/utils';

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('th-TH', { dateStyle: 'medium' });
}

export function TokenStatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
        active ? 'bg-primary/10 text-foreground' : 'bg-muted text-muted-foreground',
      )}
    >
      {active ? 'ใช้งาน' : 'เพิกถอนแล้ว'}
    </span>
  );
}

export function TokenTable({
  tokens,
  onRevoke,
}: {
  tokens: ApiToken[];
  onRevoke: (token: ApiToken) => void;
}) {
  const columns: DataTableColumn<ApiToken>[] = [
    {
      key: 'name',
      header: 'ชื่อ',
      render: (token) => <span className="font-medium">{token.name}</span>,
    },
    {
      key: 'prefix',
      header: 'คำนำหน้า',
      render: (token) => <code className="text-xs">{token.prefix}…</code>,
    },
    {
      key: 'status',
      header: 'สถานะ',
      render: (token) => <TokenStatusBadge active={token.isActive} />,
    },
    {
      key: 'lastUsedAt',
      header: 'ใช้ล่าสุด',
      render: (token) => formatDate(token.lastUsedAt),
    },
    {
      key: 'expiresAt',
      header: 'หมดอายุ',
      render: (token) => (token.expiresAt ? formatDate(token.expiresAt) : 'ไม่หมดอายุ'),
    },
    {
      key: 'createdAt',
      header: 'สร้างเมื่อ',
      render: (token) => formatDate(token.createdAt),
    },
    {
      key: 'actions',
      header: '',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (token) =>
        token.isActive ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="token-revoke-button"
            onClick={() => onRevoke(token)}
          >
            <Ban />
            <span className="hidden sm:inline">เพิกถอน</span>
          </Button>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
  ];

  return (
    <DataTable<ApiToken>
      testId="token-table"
      rowTestId="token-row"
      columns={columns}
      rows={tokens}
      getRowId={(token) => String(token.id)}
    />
  );
}
