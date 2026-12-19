'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  customerSchema,
  type CustomerFormValues,
  type CustomerInput,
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

/** ฟอร์มสร้าง/แก้ไขลูกค้า (backend: createCustomerSchema / updateCustomerSchema) */
export function CustomerForm({
  defaultValues,
  submitLabel = 'บันทึก',
  onSubmit,
  onCancel,
}: {
  defaultValues?: Partial<CustomerFormValues>;
  submitLabel?: string;
  onSubmit: (values: CustomerInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CustomerFormValues, unknown, CustomerInput>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: '',
      contactName: '',
      phone: '',
      email: '',
      isActive: true,
      notes: '',
      ...defaultValues,
    },
  });

  return (
    <form
      data-testid="customer-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="customer-name">ชื่อลูกค้า *</Label>
        <Input
          id="customer-name"
          aria-invalid={errors.name ? 'true' : undefined}
          {...register('name')}
        />
        <FieldError message={errors.name?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="customer-contact-name">ชื่อผู้ติดต่อ</Label>
        <Input
          id="customer-contact-name"
          aria-invalid={errors.contactName ? 'true' : undefined}
          {...register('contactName')}
        />
        <FieldError message={errors.contactName?.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="customer-phone">เบอร์โทรศัพท์</Label>
          <Input
            id="customer-phone"
            aria-invalid={errors.phone ? 'true' : undefined}
            {...register('phone')}
          />
          <FieldError message={errors.phone?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="customer-email">อีเมล</Label>
          <Input
            id="customer-email"
            type="email"
            aria-invalid={errors.email ? 'true' : undefined}
            {...register('email')}
          />
          <FieldError message={errors.email?.message} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>สถานะ</Label>
        <select
          id="customer-is-active"
          className={cn(selectClassName)}
          {...register('isActive')}
        >
          <option value="true">ใช้งานอยู่</option>
          <option value="false">ปิดการใช้งาน</option>
        </select>
        <FieldError message={errors.isActive?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="customer-notes">หมายเหตุ</Label>
        <textarea
          id="customer-notes"
          rows={3}
          className="flex h-24 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          aria-invalid={errors.notes ? 'true' : undefined}
          {...register('notes')}
        />
        <FieldError message={errors.notes?.message} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" data-testid="customer-form-submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังบันทึก...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
