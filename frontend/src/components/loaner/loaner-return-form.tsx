'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { loanerReturnSchema, type LoanerReturnInput, type LoanerReturnFormValues } from '@/lib/validators';
import { cn } from '@/lib/utils';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-destructive" role="alert">{message}</p>
  );
}

/** ฟอร์มคืนเครื่องยืม (เรียก onSubmit เมื่อส่งฟอร์ม) */
export function LoanerReturnForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (values: LoanerReturnInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<LoanerReturnFormValues, unknown, LoanerReturnInput>({
    resolver: zodResolver(loanerReturnSchema),
    defaultValues: { notes: '' },
  });

  async function onFormSubmit(values: LoanerReturnInput) {
    setBusy(true);
    try {
      await onSubmit(values);
      toast.success('คืนเครื่องยืมสำเร็จ');
      reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'คืนเครื่องยืมไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      data-testid="loaner-return-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onFormSubmit)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="loaner-return-notes">หมายเหตุการคืน</Label>
        <textarea id="loaner-return-notes" rows={2} {...register('notes')} />
        <FieldError message={errors.notes?.message} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" disabled={isSubmitting || busy}>
          {busy ? 'กำลังคืน...' : 'คืนเครื่องยืม'}
        </Button>
      </div>
    </form>
  );
}
