'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Part, StockLocation } from '@/lib/types';
import { stockUseSchema, type StockUseInput, type StockUseValues } from '@/lib/validators';
import { cn } from '@/lib/utils';
import { useParts } from '@/hooks/useStock';
import { useStockLocations } from '@/hooks/useStock';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-destructive" role="alert">{message}</p>
  );
}

/** ฟอร์มเบิกวัสดุจากคลังเพื่อใช้ในงานซ่อม (เรียก onSubmit เมื่อส่งฟอร์ม) */
export function StockUseForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (values: StockUseInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const { data: parts, isLoading: partsLoading } = useParts({ activeOnly: true });
  const { data: locations, isLoading: locationsLoading } = useStockLocations({
    type: 'TECHNICIAN',
  });

  const [busy, setBusy] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<StockUseValues, unknown, StockUseInput>({
    resolver: zodResolver(stockUseSchema),
    defaultValues: { partId: '', locationId: '', qty: '', reason: '' },
  });

  async function onFormSubmit(values: StockUseInput) {
    setBusy(true);
    try {
      await onSubmit(values);
      toast.success('เบิกวัสดุจากคลังสำเร็จ');
      reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'เบิกวัสดุไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  if (partsLoading || locationsLoading) return null;

  return (
    <form
      data-testid="maintenance-stock-use-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onFormSubmit)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="stock-use-part">วัสดุ/อะไหล่ *</Label>
          <select
            id="stock-use-part"
            {...register('partId')}
            className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm"
          >
            <option value="">— เลือก —</option>
            {parts?.map((p: Part) => (
              <option key={p.id} value={String(p.id)}>
                {p.code} — {p.name}
                {p.kind === 'CONSUMABLE' ? ' (วัสดุ)' : ' (อะไหล์)'}
              </option>
            ))}
          </select>
          <FieldError message={errors.partId?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="stock-use-location">ที่เก็บ *</Label>
          <select
            id="stock-use-location"
            {...register('locationId')}
            className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm"
          >
            <option value="">— เลือก —</option>
            {locations?.map((l: StockLocation) => (
              <option key={l.id} value={String(l.id)}>{l.name}</option>
            ))}
          </select>
          <FieldError message={errors.locationId?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="stock-use-qty">จำนวน *</Label>
          <Input id="stock-use-qty" type="number" min={1} {...register('qty')} />
          <FieldError message={errors.qty?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="stock-use-reason">เหตุผล</Label>
          <textarea id="stock-use-reason" rows={2} {...register('reason')} />
          <FieldError message={errors.reason?.message} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" disabled={isSubmitting || busy}>
          {busy ? 'กำลังเบิก...' : 'เบิกจากคลัง'}
        </Button>
      </div>
    </form>
  );
}
