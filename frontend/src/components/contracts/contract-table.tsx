'use client';

import { Pencil, Receipt, Trash2 } from 'lucide-react';

import { DataTable, type DataTableColumn } from '@/components/data-table/data-table';
import { Button } from '@/components/ui/button';
import type { Contract } from '@/lib/types';
import { cn } from '@/lib/utils';

export function ContractTable({
  contracts,
  canManage,
  canDelete,
  onRates,
  onEdit,
  onDelete,
}: {
  contracts: Contract[];
  /** permission: customer:manage */
  canManage: boolean;
  /** ADMIN เท่านั้น */
  canDelete: boolean;
  onRates: (contract: Contract) => void;
  onEdit: (contract: Contract) => void;
  onDelete: (contract: Contract) => void;
}) {
  const columns: DataTableColumn<Contract>[] = [
    {
      key: 'customer',
      header: 'ลูกค้า',
      render: (contract) => (
        <span className="font-medium">{contract.customer?.name ?? '—'}</span>
      ),
    },
    {
      key: 'name',
      header: 'ชื่อสัญญา',
      render: (contract) => <span className="font-medium">{contract.name}</span>,
    },
    {
      key: 'startDate',
      header: 'วันที่เริ่มต้น',
      render: (contract) => contract.startDate,
    },
    {
      key: 'endDate',
      header: 'วันที่สิ้นสุด',
      render: (contract) => contract.endDate ?? '—',
    },
    {
      key: 'assets',
      header: 'จำนวนครุภัณฑ์',
      render: (contract) => contract._count?.assets ?? 0,
    },
    {
      key: 'contractedQty',
      header: 'จำนวนเครื่องตามสัญญา',
      render: (contract) => contract.contractedQty ?? '—',
    },
    {
      key: 'actions',
      header: '',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (contract) => (
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="contract-rates-button"
            onClick={() => onRates(contract)}
          >
            <Receipt />
            <span className="hidden sm:inline">ราคา</span>
          </Button>
          {canManage ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="contract-edit-button"
              onClick={() => onEdit(contract)}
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
              data-testid="contract-delete-button"
              onClick={() => onDelete(contract)}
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
    <DataTable<Contract>
      testId="contract-table"
      rowTestId="contract-row"
      columns={columns}
      rows={contracts}
      getRowId={(contract) => String(contract.id)}
    />
  );
}
