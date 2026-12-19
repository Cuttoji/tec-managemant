'use client';

import { useForm, useWatch, type UseFormRegisterReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { AssetPicker } from '@/components/maintenance/asset-picker';
import { textareaClassName } from '@/components/maintenance/maintenance-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { MaintenanceFull } from '@/lib/types';
import {
  maintenanceCompleteSchema,
  maintenanceEditSchema,
  type MaintenanceCompleteInput,
  type MaintenanceCompleteValues,
  type MaintenanceEditInput,
  type MaintenanceEditValues,
} from '@/lib/validators';
import { cn } from '@/lib/utils';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-destructive" role="alert">
      {message}
    </p>
  );
}

/** ฟิลด์ส่วนเครื่องยืม (แสดงเมื่อติ๊กใช้เครื่องยืม) — ใช้ร่วม complete/edit */
function LoanerFields({
  usedLoaner,
  loanerAssetId,
  defaultLabel,
  pageStartProps,
  pageEndProps,
  onSelectAsset,
  error,
}: {
  usedLoaner: boolean;
  loanerAssetId: number | '';
  defaultLabel?: string;
  pageStartProps: UseFormRegisterReturn;
  pageEndProps: UseFormRegisterReturn;
  onSelectAsset: (value: number | '') => void;
  error?: string;
}) {
  if (!usedLoaner) return null;

  return (
    <div className="space-y-3 rounded-md border border-border p-3">
      <div className="space-y-1.5">
        <Label>ครุภัณฑ์ที่ให้ยืม *</Label>
        <AssetPicker
          value={loanerAssetId}
          defaultLabel={defaultLabel}
          testId="maintenance-loaner-picker"
          onChange={onSelectAsset}
        />
        <FieldError message={error} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="loaner-page-start">หน้าเริ่มต้น (เครื่องยืม)</Label>
          <Input id="loaner-page-start" type="number" min={0} {...pageStartProps} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="loaner-page-end">หน้าสิ้นสุด (เครื่องยืม)</Label>
          <Input id="loaner-page-end" type="number" min={0} {...pageEndProps} />
        </div>
      </div>
    </div>
  );
}

/** ฟอร์มปิดงาน (POST /api/maintenance/[id]/complete) */
export function CompleteForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (values: MaintenanceCompleteInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<MaintenanceCompleteValues, unknown, MaintenanceCompleteInput>({
    resolver: zodResolver(maintenanceCompleteSchema),
    defaultValues: {
      repairDetails: '',
      symptom: '',
      partReplacedAt: '',
      totalPageAtRepair: '',
      cost: '',
      usedLoaner: false,
      loanerAssetId: '',
      loanerPageStart: '',
      loanerPageEnd: '',
    },
  });

  const usedLoaner = useWatch({ control, name: 'usedLoaner' });
  const loanerAssetIdRaw = useWatch({ control, name: 'loanerAssetId' });
  const loanerAssetId: number | '' =
    typeof loanerAssetIdRaw === 'number' ? loanerAssetIdRaw : '';

  return (
    <form
      data-testid="maintenance-complete-form"
      className={cn('space-y-4')}
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="maintenance-repair-details">รายละเอียดการซ่อม *</Label>
        <textarea
          id="maintenance-repair-details"
          rows={3}
          className={cn(textareaClassName)}
          aria-invalid={errors.repairDetails ? 'true' : undefined}
          {...register('repairDetails')}
        />
        <FieldError message={errors.repairDetails?.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="maintenance-symptom">อาการที่พบ</Label>
          <Input id="maintenance-symptom" {...register('symptom')} />
          <FieldError message={errors.symptom?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="maintenance-part-replaced-at">วันที่เปลี่ยนอะไหล่</Label>
          <Input id="maintenance-part-replaced-at" type="date" {...register('partReplacedAt')} />
          <FieldError message={errors.partReplacedAt?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="maintenance-total-page">จำนวนหน้ารวมตอนซ่อม</Label>
          <Input id="maintenance-total-page" type="number" min={0} {...register('totalPageAtRepair')} />
          <FieldError message={errors.totalPageAtRepair?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="maintenance-cost">ค่าใช้จ่าย (บาท)</Label>
          <Input id="maintenance-cost" type="number" min={0} max={9999999999.99} step="0.01" {...register('cost')} />
          <FieldError message={errors.cost?.message} />
        </div>
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-input accent-primary"
          {...register('usedLoaner')}
        />
        ใช้เครื่องยืมระหว่างซ่อม
      </label>

      <LoanerFields
        usedLoaner={Boolean(usedLoaner)}
        loanerAssetId={loanerAssetId}
        pageStartProps={register('loanerPageStart')}
        pageEndProps={register('loanerPageEnd')}
        onSelectAsset={(id) =>
          setValue('loanerAssetId', id === '' ? undefined : id, { shouldValidate: true })
        }
        error={errors.loanerAssetId?.message}
      />

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังบันทึก...' : 'ปิดงาน'}
        </Button>
      </div>
    </form>
  );
}

function toEditValues(log: MaintenanceFull): MaintenanceEditValues {
  return {
    symptom: log.symptom ?? '',
    partReplacedAt: log.partReplacedAt ? log.partReplacedAt.slice(0, 10) : '',
    totalPageAtRepair: log.totalPageAtRepair ?? '',
    cost: log.cost ?? '',
    usedLoaner: log.usedLoaner,
    loanerAssetId: log.loanerAssetId ?? '',
    loanerPageStart: log.loanerPageStart ?? '',
    loanerPageEnd: log.loanerPageEnd ?? '',
    repairDetails: log.repairDetails ?? '',
  };
}

/** ฟอร์มแก้ไขรายละเอียดการซ่อม (PUT /api/maintenance/[id]) */
export function EditDetailsForm({
  log,
  onSubmit,
  onCancel,
}: {
  log: MaintenanceFull;
  onSubmit: (values: MaintenanceEditInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<MaintenanceEditValues, unknown, MaintenanceEditInput>({
    resolver: zodResolver(maintenanceEditSchema),
    defaultValues: toEditValues(log),
  });

  const usedLoaner = useWatch({ control, name: 'usedLoaner' });
  const loanerAssetIdRaw = useWatch({ control, name: 'loanerAssetId' });
  const loanerAssetId: number | '' =
    typeof loanerAssetIdRaw === 'number' ? loanerAssetIdRaw : '';

  const loanerDefaultLabel = log.loanerAsset
    ? `${log.loanerAsset.assetTag ?? `#${log.loanerAsset.id}`}${
        log.loanerAsset.model ? ` — ${log.loanerAsset.model}` : ''
      }`
    : undefined;

  return (
    <form
      data-testid="maintenance-edit-form"
      className={cn('space-y-4')}
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="maintenance-edit-repair-details">รายละเอียดการซ่อม</Label>
        <textarea
          id="maintenance-edit-repair-details"
          rows={3}
          className={cn(textareaClassName)}
          {...register('repairDetails')}
        />
        <FieldError message={errors.repairDetails?.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="maintenance-edit-symptom">อาการที่พบ</Label>
          <Input id="maintenance-edit-symptom" {...register('symptom')} />
          <FieldError message={errors.symptom?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="maintenance-edit-part-replaced-at">วันที่เปลี่ยนอะไหล่</Label>
          <Input id="maintenance-edit-part-replaced-at" type="date" {...register('partReplacedAt')} />
          <FieldError message={errors.partReplacedAt?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="maintenance-edit-total-page">จำนวนหน้ารวมตอนซ่อม</Label>
          <Input id="maintenance-edit-total-page" type="number" min={0} {...register('totalPageAtRepair')} />
          <FieldError message={errors.totalPageAtRepair?.message} />
        </div>
        {log.status === 'COMPLETED' ? (
          <div className="space-y-1.5">
            <Label htmlFor="maintenance-edit-cost">ค่าใช้จ่าย (บาท)</Label>
            <Input id="maintenance-edit-cost" type="number" min={0} max={9999999999.99} step="0.01" {...register('cost')} />
            <FieldError message={errors.cost?.message} />
          </div>
        ) : null}
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-input accent-primary"
          {...register('usedLoaner')}
        />
        ใช้เครื่องยืมระหว่างซ่อม
      </label>

      <LoanerFields
        usedLoaner={Boolean(usedLoaner)}
        loanerAssetId={loanerAssetId}
        defaultLabel={loanerDefaultLabel}
        pageStartProps={register('loanerPageStart')}
        pageEndProps={register('loanerPageEnd')}
        onSelectAsset={(id) =>
          setValue('loanerAssetId', id === '' ? undefined : id, { shouldValidate: true })
        }
        error={errors.loanerAssetId?.message}
      />

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังบันทึก...' : 'บันทึก'}
        </Button>
      </div>
    </form>
  );
}
