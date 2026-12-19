'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useParts, useStockLocations } from '@/hooks/useStock';
import { cn } from '@/lib/utils';
import {
  stockReceiveSchema,
  type StockReceiveValues,
  type StockReceiveInput,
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

/** ฟอร์มรับสินค้าเข้าที่เก็บ (backend: stockReceiveSchema) */
export function ReceiveForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (values: StockReceiveInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const { data: parts } = useParts({ activeOnly: true });
  const { data: locations } = useStockLocations();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<StockReceiveValues, unknown, StockReceiveInput>({
    resolver: zodResolver(stockReceiveSchema),
    defaultValues: { partId: '', locationId: '', qty: '', unitCost: '', reason: '' },
  });

  return (
    <form
      data-testid="stock-receive-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="receive-part">วัสดุ/อะไหล่ *</Label>
        <select id="receive-part" className={cn(selectClassName)} {...register('partId')}>
          <option value="">เลือกวัสดุ/อะไหล่</option>
          {(parts ?? []).map((part) => (
            <option key={part.id} value={String(part.id)}>
              {part.code} — {part.name}
            </option>
          ))}
        </select>
        <FieldError message={errors.partId?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="receive-location">รับเข้าที่เก็บ *</Label>
        <select
          id="receive-location"
          className={cn(selectClassName)}
          {...register('locationId')}
        >
          <option value="">เลือกที่เก็บ</option>
          {(locations ?? []).map((location) => (
            <option key={location.id} value={String(location.id)}>
              {location.name}
              {location.type === 'CENTRAL' ? ' (คลังกลาง)' : ''}
            </option>
          ))}
        </select>
        <FieldError message={errors.locationId?.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="receive-qty">จำนวน *</Label>
          <Input
            id="receive-qty"
            inputMode="numeric"
            aria-invalid={errors.qty ? 'true' : undefined}
            {...register('qty')}
          />
          <FieldError message={errors.qty?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="receive-unit-cost">ต้นทุนต่อหน่วย</Label>
          <Input
            id="receive-unit-cost"
            inputMode="decimal"
            placeholder="วัสดุสิ้นเปลืองต้องระบุ"
            aria-invalid={errors.unitCost ? 'true' : undefined}
            {...register('unitCost')}
          />
          <FieldError message={errors.unitCost?.message} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="receive-reason">หมายเหตุ</Label>
        <Input id="receive-reason" {...register('reason')} />
        <FieldError message={errors.reason?.message} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" data-testid="stock-receive-submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกรับเข้า'}
        </Button>
      </div>
    </form>
  );
}
