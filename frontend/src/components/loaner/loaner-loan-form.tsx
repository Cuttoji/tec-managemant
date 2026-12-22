'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAssets } from '@/hooks/useAssets';
import { useUsers } from '@/hooks/useUsers';
import type { Asset, User } from '@/lib/types';
import { loanerLoanSchema, type LoanerLoanInput, type LoanerLoanFormValues } from '@/lib/validators';
import { cn } from '@/lib/utils';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-destructive" role="alert">{message}</p>
  );
}

/** ฟอร์มสร้างรายการยืมเครื่องยืม (เรียก onSubmit เมื่อส่งฟอร์ม) */
export function LoanerLoanForm({
  onSubmit,
  onCancel,
  technicians,
  assets: assetsProp,
}: {
  onSubmit: (values: LoanerLoanInput) => Promise<void>;
  onCancel?: () => void;
  technicians?: User[];
  assets?: Asset[];
}) {
  const { data: assetsData, isLoading: assetsLoading } = useAssets();
  const { data: usersData, isLoading: usersLoading } = useUsers();

  const techniciansList = technicians ?? (usersData ?? []).filter((u) => u.role === 'TECHNICIAN');
  const assetsList = assetsProp ?? (assetsData?.items ?? []).filter((a) => a.isActive);

  const [busy, setBusy] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<LoanerLoanFormValues, unknown, LoanerLoanInput>({
    resolver: zodResolver(loanerLoanSchema),
    defaultValues: { assetId: '', technicianId: '', dueDate: '', notes: '' },
  });

  async function onFormSubmit(values: LoanerLoanInput) {
    setBusy(true);
    try {
      await onSubmit(values);
      toast.success('สร้างรายการยืมสำเร็จ');
      reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'สร้างรายการยืมไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  if (
    (technicians === undefined && usersLoading) ||
    (assetsProp === undefined && assetsLoading)
  )
    return null;

  return (
    <form
      data-testid="loaner-loan-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onFormSubmit)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="loaner-loan-asset">ครุภัณฑ์ที่ให้ยืม *</Label>
          <select
            id="loaner-loan-asset"
            {...register('assetId')}
            className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm"
          >
            <option value="">— เลือก —</option>
            {assetsList.map((a) => (
              <option key={a.id} value={String(a.id)}>
                {a.assetTag ?? `#${a.id}`}{a.model ? ` — ${a.model}` : ''}
              </option>
            ))}
          </select>
          <FieldError message={errors.assetId?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="loaner-loan-technician">ช่างผู้ยืม *</Label>
          <select
            id="loaner-loan-technician"
            {...register('technicianId')}
            className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm"
          >
            <option value="">— เลือก —</option>
            {techniciansList.map((t) => (
              <option key={t.id} value={String(t.id)}>
                {t.name}
              </option>
            ))}
          </select>
          <FieldError message={errors.technicianId?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="loaner-loan-due-date">วันที่ครบกำหนดคืน</Label>
          <Input id="loaner-loan-due-date" type="date" {...register('dueDate')} />
          <FieldError message={errors.dueDate?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="loaner-loan-notes">หมายเหตุ</Label>
          <textarea id="loaner-loan-notes" rows={2} {...register('notes')} />
          <FieldError message={errors.notes?.message} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" disabled={isSubmitting || busy}>
          {busy ? 'กำลังบันทึก...' : 'สร้างรายการยืม'}
        </Button>
      </div>
    </form>
  );
}
