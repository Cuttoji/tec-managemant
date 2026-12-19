'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  partSchema,
  type PartFormValues,
  type PartInput,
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

/** ฟอร์มสร้าง/แก้ไขวัสดุ/อะไหล่ (backend: createPartSchema / updatePartSchema) */
export function PartForm({
  defaultValues,
  submitLabel = 'บันทึก',
  onSubmit,
  onCancel,
}: {
  defaultValues?: Partial<PartFormValues>;
  submitLabel?: string;
  onSubmit: (values: PartInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PartFormValues, unknown, PartInput>({
    resolver: zodResolver(partSchema),
    defaultValues: {
      code: '',
      name: '',
      kind: 'PART',
      unit: 'ชิ้น',
      minQty: '',
      isActive: true,
      ...defaultValues,
    },
  });

  return (
    <form
      data-testid="part-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="part-code">รหัส *</Label>
          <Input
            id="part-code"
            aria-invalid={errors.code ? 'true' : undefined}
            {...register('code')}
          />
          <FieldError message={errors.code?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="part-kind">ประเภท *</Label>
          <select id="part-kind" className={cn(selectClassName)} {...register('kind')}>
            <option value="PART">อะไหล่ (มีล็อต/FIFO)</option>
            <option value="CONSUMABLE">วัสดุสิ้นเปลือง</option>
          </select>
          <FieldError message={errors.kind?.message} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="part-name">ชื่อวัสดุ/อะไหล่ *</Label>
        <Input
          id="part-name"
          aria-invalid={errors.name ? 'true' : undefined}
          {...register('name')}
        />
        <FieldError message={errors.name?.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="part-unit">หน่วยนับ</Label>
          <Input id="part-unit" {...register('unit')} />
          <FieldError message={errors.unit?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="part-min-qty">จุดสั่งซื้อ (ขั้นต่ำ)</Label>
          <Input
            id="part-min-qty"
            inputMode="numeric"
            aria-invalid={errors.minQty ? 'true' : undefined}
            {...register('minQty')}
          />
          <FieldError message={errors.minQty?.message} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="part-is-active">สถานะ</Label>
        <select
          id="part-is-active"
          className={cn(selectClassName)}
          {...register('isActive')}
        >
          <option value="true">ใช้งานอยู่</option>
          <option value="false">ปิดการใช้งาน</option>
        </select>
        <FieldError message={errors.isActive?.message} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" data-testid="part-form-submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังบันทึก...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
