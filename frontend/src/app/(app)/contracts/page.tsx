'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';

import { ContractForm } from '@/components/contracts/contract-form';
import { ContractRatesDialog } from '@/components/contracts/contract-rates-dialog';
import { ContractTable } from '@/components/contracts/contract-table';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  createContract,
  deleteContract,
  updateContract,
  useContracts,
} from '@/hooks/useCustomers';
import { useSession } from '@/hooks/useSession';
import { ApiError } from '@/lib/api';
import { has, isAdmin } from '@/lib/permissions';
import type { Contract } from '@/lib/types';
import type { ContractInput } from '@/lib/validators';

export default function ContractsPage() {
  const { user } = useSession();
  const { data, error, isLoading, mutate } = useContracts();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Contract | null>(null);
  const [deleting, setDeleting] = React.useState<Contract | null>(null);
  const [ratesContract, setRatesContract] = React.useState<Contract | null>(null);

  const canManage = has(user, 'customer:manage');
  const canDelete = isAdmin(user);
  const items = data ?? [];

  async function handleCreate(values: ContractInput) {
    try {
      await createContract(values);
      toast.success('เพิ่มสัญญาสำเร็จ');
      setCreateOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'เพิ่มสัญญาไม่สำเร็จ');
    }
  }

  async function handleEdit(values: ContractInput) {
    if (!editing) return;
    try {
      await updateContract(editing.id, values);
      toast.success('บันทึกการแก้ไขสำเร็จ');
      setEditing(null);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'บันทึกการแก้ไขไม่สำเร็จ');
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteContract(deleting.id);
      toast.success('ลบสัญญาสำเร็จ');
      setDeleting(null);
      await mutate();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        toast.error('ไม่สามารถลบได้ เนื่องจากมีครุภัณฑ์เชื่อมโยงอยู่กับสัญญานี้');
      } else if (err instanceof ApiError && err.status === 404) {
        toast.error('ไม่พบสัญญานี้ในระบบ');
      } else {
        toast.error(err instanceof Error ? err.message : 'ลบสัญญาไม่สำเร็จ');
      }
    }
  }

  return (
    <div data-testid="contracts-page" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">สัญญา</h1>
          <p className="text-muted-foreground">จัดการสัญญาลูกค้า</p>
        </div>
        {canManage ? (
          <Button data-testid="contract-add-button" onClick={() => setCreateOpen(true)}>
            <Plus />
            เพิ่มสัญญา
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState
          title="โหลดข้อมูลไม่สำเร็จ"
          description={error instanceof Error ? error.message : undefined}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="ยังไม่มีสัญญา"
          description="เพิ่มสัญญาเพื่อเริ่มจัดการข้อมูลสัญญาลูกค้า"
        />
      ) : (
        <ContractTable
          contracts={items}
          canManage={canManage}
          canDelete={canDelete}
          onRates={setRatesContract}
          onEdit={setEditing}
          onDelete={setDeleting}
        />
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>เพิ่มสัญญา</DialogTitle>
            <DialogDescription>กรอกรายละเอียดสัญญาใหม่</DialogDescription>
          </DialogHeader>
          <ContractForm
            submitLabel="เพิ่มสัญญา"
            onSubmit={handleCreate}
            onCancel={() => setCreateOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>แก้ไขสัญญา</DialogTitle>
            <DialogDescription>แก้ไขรายละเอียดสัญญา</DialogDescription>
          </DialogHeader>
          {editing ? (
            <ContractForm
              defaultValues={{
                customerId: String(editing.customerId),
                name: editing.name,
                startDate: editing.startDate,
                endDate: editing.endDate ?? '',
                description: editing.description ?? '',
                contractedQty: editing.contractedQty ?? '',
              }}
              submitLabel="บันทึก"
              onSubmit={handleEdit}
              onCancel={() => setEditing(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ลบสัญญา</DialogTitle>
            <DialogDescription>
              ยืนยันการลบ “{deleting?.name}” การลบจะถาวรและทำได้เมื่อไม่มีครุภัณฑ์เชื่อมโยงอยู่กับสัญญานี้
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              ยกเลิก
            </Button>
            <Button
              variant="destructive"
              data-testid="contract-delete-confirm"
              onClick={handleDelete}
            >
              ลบ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ContractRatesDialog
        contract={ratesContract}
        open={ratesContract !== null}
        onOpenChange={(open) => {
          if (!open) setRatesContract(null);
        }}
      />
    </div>
  );
}
