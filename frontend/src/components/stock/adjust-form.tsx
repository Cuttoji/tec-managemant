'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useParts, useStockLocations } from '@/hooks/useStock';
import { cn } from '@/lib/utils';
import {
  stockAdjustSchema,
  type StockAdjustValues,
  type StockAdjustInput,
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

/** ฟอร์มปรับยอดคงเหลือ (backend: stockAdjustSchema — ต้องระบุเหตุผล, delta ≠ 0) */
export function AdjustForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (values: StockAdjustInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const { data: parts } = useParts({ activeOnly: true });
  const { data: locations } = useStockLocations();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<StockAdjustValues, unknown, StockAdjustInput>({
    resolver: zodResolver(stockAdjustSchema),
    defaultValues: { partId: '', locationId: '', delta: '', reason: '' },
  });

  return (
    <form
      data-testid="stock-adjust-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="adjust-part">วัสดุ/อะไหล่ *</Label>
        <select id="adjust-part" className={cn(selectClassName)} {...register('partId')}>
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
        <Label htmlFor="adjust-location">ที่เก็บ *</Label>
        <select id="adjust-location" className={cn(selectClassName)} {...register('locationId')}>
          <option value="">เลือกที่เก็บ</option>
          {(locations ?? []).map((location) => (
            <option key={location.id} value={String(location.id)}>
              {location.name}
            </option>
          ))}
        </select>
        <FieldError message={errors.locationId?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="adjust-delta">จำนวนที่ปรับ (+ เพิ่ม / − ลด) *</Label>
        <Input
          id="adjust-delta"
          inputMode="numeric"
          placeholder="เช่น 5 หรือ -3"
          aria-invalid={errors.delta ? 'true' : undefined}
          {...register('delta')}
        />
        <FieldError message={errors.delta?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="adjust-reason">เหตุผลการปรับยอด *</Label>
        <Input
          id="adjust-reason"
          aria-invalid={errors.reason ? 'true' : undefined}
          {...register('reason')}
        />
        <FieldError message={errors.reason?.message} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" data-testid="stock-adjust-submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกการปรับยอด'}
        </Button>
      </div>
    </form>
  );
}
