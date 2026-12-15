'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  apiTokenSchema,
  type ApiTokenFormValues,
  type ApiTokenInput,
} from '@/lib/validators';

/** ฟอร์มสร้าง API token (mirror backend createApiTokenSchema) */
export function TokenForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (values: ApiTokenInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ApiTokenFormValues, unknown, ApiTokenInput>({
    resolver: zodResolver(apiTokenSchema),
    defaultValues: { name: '', expiresInDays: '' },
  });

  return (
    <form
      data-testid="token-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="token-name">ชื่อ token *</Label>
        <Input
          id="token-name"
          placeholder="เช่น ระบบ ERP"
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
        <Label htmlFor="token-expires">อายุการใช้งาน (วัน)</Label>
        <Input
          id="token-expires"
          type="number"
          min={1}
          max={3650}
          placeholder="เว้นว่าง = ไม่มีวันหมดอายุ"
          aria-invalid={errors.expiresInDays ? 'true' : undefined}
          {...register('expiresInDays')}
        />
        {errors.expiresInDays?.message ? (
          <p className="text-sm text-destructive" role="alert">
            {errors.expiresInDays.message}
          </p>
        ) : null}
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" data-testid="token-form-submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังสร้าง...' : 'สร้าง token'}
        </Button>
      </div>
    </form>
  );
}
