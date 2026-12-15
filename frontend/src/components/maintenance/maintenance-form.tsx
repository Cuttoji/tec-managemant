'use client';

import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { AssetPicker } from '@/components/maintenance/asset-picker';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  maintenanceCreateSchema,
  type MaintenanceCreateInput,
  type MaintenanceCreateValues,
} from '@/lib/validators';
import { cn } from '@/lib/utils';

export const textareaClassName =
  'flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-destructive" role="alert">
      {message}
    </p>
  );
}

/** ฟอร์มเปิดงานซ่อมใหม่ (POST /api/maintenance) */
export function MaintenanceForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (values: MaintenanceCreateInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<MaintenanceCreateValues, unknown, MaintenanceCreateInput>({
    resolver: zodResolver(maintenanceCreateSchema),
    defaultValues: { assetId: '', issueDetails: '' },
  });

  const assetIdRaw = useWatch({ control, name: 'assetId' });
  const assetId: number | '' = typeof assetIdRaw === 'number' ? assetIdRaw : '';

  return (
    <form
      data-testid="maintenance-form"
      className={cn('space-y-4')}
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="space-y-1.5">
        <Label>ครุภัณฑ์ *</Label>
        <AssetPicker
          value={assetId}
          testId="maintenance-form-asset-picker"
          onChange={(id) => setValue('assetId', id, { shouldValidate: true })}
        />
        <FieldError message={errors.assetId?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="maintenance-issue-details">รายละเอียดอาการ *</Label>
        <textarea
          id="maintenance-issue-details"
          rows={4}
          className={cn(textareaClassName)}
          aria-invalid={errors.issueDetails ? 'true' : undefined}
          {...register('issueDetails')}
        />
        <FieldError message={errors.issueDetails?.message} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" data-testid="maintenance-form-submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังบันทึก...' : 'เปิดงานซ่อม'}
        </Button>
      </div>
    </form>
  );
}
