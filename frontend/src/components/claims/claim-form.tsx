'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useParts } from '@/hooks/useStock';
import { cn } from '@/lib/utils';
import { claimSchema, type ClaimFormValues, type ClaimInput } from '@/lib/validators';

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-destructive" role="alert">
      {message}
    </p>
  );
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/** ฟอร์มบันทึกการส่งเคลมอะไหล่ (backend: createClaimSchema — เฉพาะ kind = PART) */
export function ClaimForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (values: ClaimInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const { data: parts } = useParts({ kind: 'PART', activeOnly: true });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ClaimFormValues, unknown, ClaimInput>({
    resolver: zodResolver(claimSchema),
    defaultValues: {
      claimNo: '',
      supplierName: '',
      partId: '',
      qty: '',
      sentAt: todayIso(),
      note: '',
    },
  });

  return (
    <form
      data-testid="claim-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="claim-no">เลขที่เคลม *</Label>
          <Input
            id="claim-no"
            aria-invalid={errors.claimNo ? 'true' : undefined}
            {...register('claimNo')}
          />
          <FieldError message={errors.claimNo?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="claim-sent-at">วันที่ส่งเคลม *</Label>
          <Input
            id="claim-sent-at"
            type="date"
            aria-invalid={errors.sentAt ? 'true' : undefined}
            {...register('sentAt')}
          />
          <FieldError message={errors.sentAt?.message} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="claim-supplier">ผู้ขาย/ผู้จัดจำหน่าย *</Label>
        <Input
          id="claim-supplier"
          aria-invalid={errors.supplierName ? 'true' : undefined}
          {...register('supplierName')}
        />
        <FieldError message={errors.supplierName?.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="claim-part">อะไหล่ *</Label>
          <select id="claim-part" className={cn(selectClassName)} {...register('partId')}>
            <option value="">เลือกอะไหล่</option>
            {(parts ?? []).map((part) => (
              <option key={part.id} value={String(part.id)}>
                {part.code} — {part.name}
              </option>
            ))}
          </select>
          <FieldError message={errors.partId?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="claim-qty">จำนวน *</Label>
          <Input
            id="claim-qty"
            inputMode="numeric"
            aria-invalid={errors.qty ? 'true' : undefined}
            {...register('qty')}
          />
          <FieldError message={errors.qty?.message} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="claim-note">หมายเหตุ</Label>
        <textarea
          id="claim-note"
          rows={3}
          className="flex h-24 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          {...register('note')}
        />
        <FieldError message={errors.note?.message} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" data-testid="claim-form-submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกการเคลม'}
        </Button>
      </div>
    </form>
  );
}
