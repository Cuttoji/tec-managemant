'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  createContractRate,
  deleteContractRate,
  updateContractRate,
  useContractRates,
} from '@/hooks/useCustomers';
import { useSession } from '@/hooks/useSession';
import { has } from '@/lib/permissions';
import type { Contract, ContractRate } from '@/lib/types';
import {
  contractRateSchema,
  type ContractRateFormValues,
  type ContractRateInput,
} from '@/lib/validators';

const EMPTY_RATE_FORM = {
  pricePerPageBw: '',
  pricePerPageColor: '',
  effectiveFrom: '',
  effectiveTo: '',
};

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-destructive" role="alert">
      {message}
    </p>
  );
}

/** ฟอร์แมตจำนวนเงินแบบ th-TH (สูงสุด 4 ตำแหน่งทศนิยม) */
function formatPrice(value: string): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  return amount.toLocaleString('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

/** ไดอะล็อกประวัติราคาต่อแผ่นของสัญญา + ฟอร์มเพิ่ม/แก้ไข (permission: customer:manage) */
export function ContractRatesDialog({
  contract,
  open,
  onOpenChange,
}: {
  contract: Contract | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useSession();
  const canManage = has(user, 'customer:manage');
  const contractId = contract?.id ?? null;

  const { data, error, isLoading, mutate } = useContractRates(contractId);
  const items = data ?? [];

  const [editing, setEditing] = React.useState<ContractRate | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContractRateFormValues, unknown, ContractRateInput>({
    resolver: zodResolver(contractRateSchema),
    defaultValues: EMPTY_RATE_FORM,
  });

  function handleOpenChange(nextOpen: boolean) {
    setEditing(null);
    reset(EMPTY_RATE_FORM);
    onOpenChange(nextOpen);
  }

  function startEdit(rate: ContractRate) {
    setEditing(rate);
    reset({
      pricePerPageBw: rate.pricePerPageBw,
      pricePerPageColor: rate.pricePerPageColor,
      effectiveFrom: rate.effectiveFrom.slice(0, 10),
      effectiveTo: rate.effectiveTo ? rate.effectiveTo.slice(0, 10) : '',
    });
  }

  function cancelEdit() {
    setEditing(null);
    reset(EMPTY_RATE_FORM);
  }

  async function handleSave(values: ContractRateInput) {
    if (contractId == null) return;
    try {
      if (editing) {
        await updateContractRate(contractId, editing.id, values);
        toast.success('บันทึกการแก้ไขราคาสำเร็จ');
      } else {
        await createContractRate(contractId, values);
        toast.success('เพิ่มราคาสำเร็จ');
      }
      setEditing(null);
      reset(EMPTY_RATE_FORM);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'บันทึกราคาไม่สำเร็จ');
    }
  }

  async function handleDelete(rate: ContractRate) {
    if (contractId == null) return;
    try {
      await deleteContractRate(contractId, rate.id);
      toast.success('ลบราคาสำเร็จ');
      setEditing((current) => (current?.id === rate.id ? null : current));
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ลบราคาไม่สำเร็จ');
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        data-testid="contract-rates-dialog"
        className="w-[calc(100vw-2rem)] max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>ประวัติราคา</DialogTitle>
          <DialogDescription>
            ราคาต่อแผ่นของสัญญา {contract?.name ?? ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            {isLoading ? (
              <LoadingState className="min-h-[120px]" label="กำลังโหลดประวัติราคา..." />
            ) : error ? (
              <ErrorState
                className="min-h-[120px]"
                title="โหลดประวัติราคาไม่สำเร็จ"
                description={error instanceof Error ? error.message : undefined}
              />
            ) : items.length === 0 ? (
              <EmptyState className="min-h-[120px]" title="ยังไม่มีประวัติราคา" />
            ) : (
              <ul className="divide-y divide-border rounded-md border border-border">
                {items.map((rate) => (
                  <li
                    key={rate.id}
                    data-testid="contract-rate-row"
                    className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 text-sm"
                  >
                    <div className="space-y-0.5">
                      <div className="font-medium">
                        {rate.effectiveFrom.slice(0, 10)} –{' '}
                        {rate.effectiveTo ? rate.effectiveTo.slice(0, 10) : '—'}
                      </div>
                      <div className="text-muted-foreground">
                        ราคาขาวดำ {formatPrice(rate.pricePerPageBw)} บาท/แผ่น · ราคาสี{' '}
                        {formatPrice(rate.pricePerPageColor)} บาท/แผ่น
                      </div>
                    </div>
                    {canManage ? (
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          data-testid="contract-rate-edit-button"
                          onClick={() => startEdit(rate)}
                        >
                          <Pencil />
                          <span className="hidden sm:inline">แก้ไข</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          data-testid="contract-rate-delete-button"
                          onClick={() => void handleDelete(rate)}
                        >
                          <Trash2 />
                          <span className="hidden sm:inline">ลบ</span>
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {canManage ? (
            <form
              data-testid="contract-rate-form"
              className="space-y-3 rounded-md border border-border p-3"
              noValidate
              onSubmit={handleSubmit(handleSave)}
            >
              <p className="text-sm font-medium">{editing ? 'แก้ไขราคา' : 'เพิ่มราคาใหม่'}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="contract-rate-bw">ราคาขาวดำ (บาท/แผ่น) *</Label>
                  <Input
                    id="contract-rate-bw"
                    type="number"
                    step="0.0001"
                    min={0}
                    aria-invalid={errors.pricePerPageBw ? 'true' : undefined}
                    {...register('pricePerPageBw')}
                  />
                  <FieldError message={errors.pricePerPageBw?.message} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contract-rate-color">ราคาสี (บาท/แผ่น) *</Label>
                  <Input
                    id="contract-rate-color"
                    type="number"
                    step="0.0001"
                    min={0}
                    aria-invalid={errors.pricePerPageColor ? 'true' : undefined}
                    {...register('pricePerPageColor')}
                  />
                  <FieldError message={errors.pricePerPageColor?.message} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contract-rate-from">เริ่มมีผล *</Label>
                  <Input
                    id="contract-rate-from"
                    type="date"
                    aria-invalid={errors.effectiveFrom ? 'true' : undefined}
                    {...register('effectiveFrom')}
                  />
                  <FieldError message={errors.effectiveFrom?.message} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contract-rate-to">สิ้นสุด</Label>
                  <Input
                    id="contract-rate-to"
                    type="date"
                    aria-invalid={errors.effectiveTo ? 'true' : undefined}
                    {...register('effectiveTo')}
                  />
                  <FieldError message={errors.effectiveTo?.message} />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                {editing ? (
                  <Button type="button" variant="outline" onClick={cancelEdit}>
                    ยกเลิกแก้ไข
                  </Button>
                ) : null}
                <Button
                  type="submit"
                  data-testid="contract-rate-form-submit"
                  disabled={isSubmitting}
                >
                  <Plus />
                  {isSubmitting ? 'กำลังบันทึก...' : editing ? 'บันทึก' : 'เพิ่มราคา'}
                </Button>
              </div>
            </form>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
