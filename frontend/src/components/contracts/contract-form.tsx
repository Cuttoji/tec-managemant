'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCustomers } from '@/hooks/useCustomers';
import {
  contractSchema,
  type ContractFormValues,
  type ContractInput,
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

/** ฟอร์มสร้าง/แก้ไขสัญญา (backend: createContractSchema / updateContractSchema) */
export function ContractForm({
  defaultValues,
  submitLabel = 'บันทึก',
  onSubmit,
  onCancel,
}: {
  defaultValues?: Partial<ContractFormValues>;
  submitLabel?: string;
  onSubmit: (values: ContractInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ContractFormValues, unknown, ContractInput>({
    resolver: zodResolver(contractSchema),
    defaultValues: {
      customerId: '',
      name: '',
      startDate: '',
      endDate: '',
      description: '',
      contractedQty: '',
      ...defaultValues,
    },
  });
  const { data: customers } = useCustomers();

  return (
    <form
      data-testid="contract-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="contract-customer">ลูกค้า *</Label>
        <select
          id="contract-customer"
          data-testid="contract-customer-select"
          className={selectClassName}
          aria-invalid={errors.customerId ? 'true' : undefined}
          {...register('customerId')}
        >
          <option value="">กรุณาเลือกลูกค้า</option>
          {(customers ?? []).map((customer) => (
            <option key={customer.id} value={String(customer.id)}>
              {customer.name}
            </option>
          ))}
        </select>
        <FieldError message={errors.customerId?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="contract-name">ชื่อสัญญา *</Label>
        <Input
          id="contract-name"
          aria-invalid={errors.name ? 'true' : undefined}
          {...register('name')}
        />
        <FieldError message={errors.name?.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="contract-start-date">วันที่เริ่มต้น *</Label>
          <Input
            id="contract-start-date"
            type="date"
            aria-invalid={errors.startDate ? 'true' : undefined}
            {...register('startDate')}
          />
          <FieldError message={errors.startDate?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="contract-end-date">วันที่สิ้นสุด</Label>
          <Input
            id="contract-end-date"
            type="date"
            aria-invalid={errors.endDate ? 'true' : undefined}
            {...register('endDate')}
          />
          <FieldError message={errors.endDate?.message} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="contract-description">คำอธิบาย</Label>
        <textarea
          id="contract-description"
          rows={3}
          className="flex h-24 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          aria-invalid={errors.description ? 'true' : undefined}
          {...register('description')}
        />
        <FieldError message={errors.description?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="contract-contracted-qty">จำนวนเครื่องตามสัญญา</Label>
        <Input
          id="contract-contracted-qty"
          type="number"
          min={0}
          step={1}
          aria-invalid={errors.contractedQty ? 'true' : undefined}
          {...register('contractedQty')}
        />
        <FieldError message={errors.contractedQty?.message} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" data-testid="contract-form-submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังบันทึก...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
