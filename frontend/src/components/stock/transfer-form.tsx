'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useParts, useStockLocations } from '@/hooks/useStock';
import { cn } from '@/lib/utils';
import {
  stockTransferSchema,
  type StockTransferValues,
  type StockTransferInput,
} from '@/lib/validators';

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

/** ฟอร์มโอนวัสดุระหว่างที่เก็บ (backend: stockTransferSchema) */
export function TransferForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (values: StockTransferInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const { data: parts } = useParts({ activeOnly: true });
  const { data: locations } = useStockLocations();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<StockTransferValues, unknown, StockTransferInput>({
    resolver: zodResolver(stockTransferSchema),
    defaultValues: {
      partId: '',
      fromLocationId: '',
      toLocationId: '',
      qty: '',
      reason: '',
    },
  });

  return (
    <form
      data-testid="stock-transfer-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="transfer-part">วัสดุ/อะไหล่ *</Label>
        <select id="transfer-part" className={cn(selectClassName)} {...register('partId')}>
          <option value="">เลือกวัสดุ/อะไหล่</option>
          {(parts ?? []).map((part) => (
            <option key={part.id} value={String(part.id)}>
              {part.code} — {part.name}
            </option>
          ))}
        </select>
        <FieldError message={errors.partId?.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="transfer-from">จากที่เก็บ *</Label>
          <select
            id="transfer-from"
            className={cn(selectClassName)}
            {...register('fromLocationId')}
          >
            <option value="">เลือกต้นทาง</option>
            {(locations ?? []).map((location) => (
              <option key={location.id} value={String(location.id)}>
                {location.name}
              </option>
            ))}
          </select>
          <FieldError message={errors.fromLocationId?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="transfer-to">ไปที่เก็บ *</Label>
          <select
            id="transfer-to"
            className={cn(selectClassName)}
            {...register('toLocationId')}
          >
            <option value="">เลือกปลายทาง</option>
            {(locations ?? []).map((location) => (
              <option key={location.id} value={String(location.id)}>
                {location.name}
              </option>
            ))}
          </select>
          <FieldError message={errors.toLocationId?.message} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="transfer-qty">จำนวน *</Label>
        <Input
          id="transfer-qty"
          inputMode="numeric"
          aria-invalid={errors.qty ? 'true' : undefined}
          {...register('qty')}
        />
        <FieldError message={errors.qty?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="transfer-reason">หมายเหตุ</Label>
        <Input id="transfer-reason" {...register('reason')} />
        <FieldError message={errors.reason?.message} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" data-testid="stock-transfer-submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกการโอน'}
        </Button>
      </div>
    </form>
  );
}
