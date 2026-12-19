'use client';

import { Pencil, Trash2 } from 'lucide-react';

import { DataTable, type DataTableColumn } from '@/components/data-table/data-table';
import { Button } from '@/components/ui/button';
import type { CustomerWithCounts } from '@/lib/types';
import { cn } from '@/lib/utils';

export function CustomerTable({
  customers,
  canManage,
  canDelete,
  onEdit,
  onDelete,
}: {
  customers: CustomerWithCounts[];
  /** permission: customer:manage */
  canManage: boolean;
  /** ADMIN เท่านั้น */
  canDelete: boolean;
  onEdit: (customer: CustomerWithCounts) => void;
  onDelete: (customer: CustomerWithCounts) => void;
}) {
  const columns: DataTableColumn<CustomerWithCounts>[] = [
    {
      key: 'name',
      header: 'ชื่อลูกค้า',
      render: (customer) => <span className="font-medium">{customer.name}</span>,
    },
    {
      key: 'contactName',
      header: 'ผู้ติดต่อ',
      render: (customer) => customer.contactName ?? '—',
    },
    {
      key: 'phone',
      header: 'โทรศัพท์',
      render: (customer) => customer.phone ?? '—',
    },
    {
      key: 'email',
      header: 'อีเมล',
      render: (customer) => customer.email ?? '—',
    },
    {
      key: 'isActive',
      header: 'สถานะ',
      render: (customer) => (
        <span
          className={cn(
            'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
            customer.isActive
              ? 'bg-primary/10 text-primary'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {customer.isActive ? 'ใช้งานอยู่' : 'ปิดการใช้งาน'}
        </span>
      ),
    },
    {
      key: 'counts',
      header: 'สรุป',
      render: (customer) => (
        <div className="text-sm text-muted-foreground">
          {customer._count?.assets ?? 0} ครุภัณฑ์ ·
          {customer._count?.contracts ?? 0} สัญญา ·
          {customer._count?.locations ?? 0} สถานที่
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (customer) => (
        <div className="flex justify-end gap-2">
          {canManage ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="customer-edit-button"
              onClick={() => onEdit(customer)}
            >
              <Pencil />
              <span className="hidden sm:inline">แก้ไข</span>
            </Button>
          ) : null}
          {canDelete ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="customer-delete-button"
              onClick={() => onDelete(customer)}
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
    <DataTable<CustomerWithCounts>
      testId="customer-table"
      rowTestId="customer-row"
      columns={columns}
      rows={customers}
      getRowId={(customer) => String(customer.id)}
    />
  );
}
