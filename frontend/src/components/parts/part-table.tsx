'use client';

import { Pencil, Trash2 } from 'lucide-react';

import { DataTable, type DataTableColumn } from '@/components/data-table/data-table';
import { Button } from '@/components/ui/button';
import type { Part } from '@/lib/types';
import { cn } from '@/lib/utils';

const KIND_LABEL: Record<Part['kind'], string> = {
  PART: 'อะไหล่',
  CONSUMABLE: 'วัสดุสิ้นเปลือง',
};

export function PartTable({
  parts,
  canManage,
  onEdit,
  onDelete,
}: {
  parts: Part[];
  /** permission: stock:manage */
  canManage: boolean;
  onEdit: (part: Part) => void;
  onDelete: (part: Part) => void;
}) {
  const columns: DataTableColumn<Part>[] = [
    {
      key: 'code',
      header: 'รหัส',
      render: (part) => <span className="font-mono text-xs">{part.code}</span>,
    },
    {
      key: 'name',
      header: 'ชื่อ',
      render: (part) => <span className="font-medium">{part.name}</span>,
    },
    {
      key: 'kind',
      header: 'ประเภท',
      render: (part) => (
        <span
          className={cn(
            'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
            part.kind === 'PART'
              ? 'bg-primary/10 text-primary'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {KIND_LABEL[part.kind]}
        </span>
      ),
    },
    {
      key: 'unit',
      header: 'หน่วย',
      render: (part) => part.unit,
    },
    {
      key: 'minQty',
      header: 'จุดสั่งซื้อ',
      render: (part) => (part.minQty === null ? '—' : part.minQty.toLocaleString('th-TH')),
    },
    {
      key: 'isActive',
      header: 'สถานะ',
      render: (part) => (
        <span
          className={cn(
            'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
            part.isActive
              ? 'bg-primary/10 text-primary'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {part.isActive ? 'ใช้งานอยู่' : 'ปิดการใช้งาน'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (part) => (
        <div className="flex justify-end gap-2">
          {canManage ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="part-edit-button"
              onClick={() => onEdit(part)}
            >
              <Pencil />
              <span className="hidden sm:inline">แก้ไข</span>
            </Button>
          ) : null}
          {canManage ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="part-delete-button"
              onClick={() => onDelete(part)}
            >
              <Trash2 />
              <span className="hidden sm:inline">ลบ</span>
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <DataTable<Part>
      testId="part-table"
      rowTestId="part-row"
      columns={columns}
      rows={parts}
      getRowId={(part) => part.id}
    />
  );
}
