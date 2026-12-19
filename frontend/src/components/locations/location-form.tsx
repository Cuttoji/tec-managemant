'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCustomers } from '@/hooks/useCustomers';
import {
  locationSchema,
  type LocationFormValues,
  type LocationInput,
} from '@/lib/validators';

/** ฟอร์มสร้าง/แก้ไขสถานที่ (backend รับเฉพาะ `name`) */
export function LocationForm({
  defaultValues,
  submitLabel = 'บันทึก',
  onSubmit,
  onCancel,
}: {
  defaultValues?: Partial<LocationFormValues>;
  submitLabel?: string;
  onSubmit: (values: LocationInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LocationFormValues, unknown, LocationInput>({
    resolver: zodResolver(locationSchema),
    defaultValues: { name: '', customerId: '', ...defaultValues },
  });
  const { data: customers } = useCustomers();

  return (
    <form
      data-testid="location-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="location-name">ชื่อสถานที่ *</Label>
        <Input
          id="location-name"
          aria-invalid={errors.name ? 'true' : undefined}
          {...register('name')}
        />
        {errors.name?.message ? (
          <p className="text-sm text-destructive" role="alert">
            {errors.name.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="location-customer">ลูกค้า</Label>
        <select
          id="location-customer"
          data-testid="location-customer-select"
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          {...register('customerId')}
        >
          <option value="">ไม่ระบุ</option>
          {(customers ?? []).map((customer) => (
            <option key={customer.id} value={String(customer.id)}>{customer.name}</option>
          ))}
        </select>
        {errors.customerId?.message ? (
          <p className="text-sm text-destructive" role="alert">{errors.customerId.message}</p>
        ) : null}
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" data-testid="location-form-submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังบันทึก...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
