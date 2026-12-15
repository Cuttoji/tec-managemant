'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ASSET_TYPE_OPTIONS } from '@/components/assets/asset-table';
import { useLocations } from '@/hooks/useLocations';
import type { Asset } from '@/lib/types';
import {
  assetSchema,
  type AssetFormValues,
  type AssetInput,
} from '@/lib/validators';
import { cn } from '@/lib/utils';

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

const EMPTY_ASSET_FORM: AssetFormValues = {
  type: 'PRINTER',
  model: '',
  assetTag: '',
  serialNumber: '',
  locationId: '',
  cpu: '',
  ramGb: '',
  storageType: '',
  storageGb: '',
  purchaseDate: '',
};

/** แปลง Asset → ค่าเริ่มต้นของฟอร์ม */
export function toAssetFormValues(asset: Asset): AssetFormValues {
  return {
    type: asset.type,
    model: asset.model ?? '',
    assetTag: asset.assetTag ?? '',
    serialNumber: asset.serialNumber ?? '',
    locationId: asset.locationId ?? '',
    cpu: asset.cpu ?? '',
    ramGb: asset.ramGb ?? '',
    storageType: asset.storageType ?? '',
    storageGb: asset.storageGb ?? '',
    purchaseDate: asset.purchaseDate ? asset.purchaseDate.slice(0, 10) : '',
  };
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-destructive" role="alert">
      {message}
    </p>
  );
}

export function AssetForm({
  defaultValues,
  submitLabel = 'บันทึก',
  onSubmit,
  onCancel,
}: {
  defaultValues?: Partial<AssetFormValues>;
  submitLabel?: string;
  onSubmit: (values: AssetInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const { data: locations } = useLocations();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AssetFormValues, unknown, AssetInput>({
    resolver: zodResolver(assetSchema),
    defaultValues: { ...EMPTY_ASSET_FORM, ...defaultValues },
  });

  return (
    <form
      data-testid="asset-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="asset-type">ประเภท *</Label>
          <select
            id="asset-type"
            className={cn(selectClassName)}
            aria-invalid={errors.type ? 'true' : undefined}
            {...register('type')}
          >
            {ASSET_TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <FieldError message={errors.type?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="asset-location">ที่ตั้ง</Label>
          <select
            id="asset-location"
            className={cn(selectClassName)}
            {...register('locationId')}
          >
            <option value="">ไม่ระบุ</option>
            {(locations ?? []).map((location) => (
              <option key={location.id} value={String(location.id)}>
                {location.name}
              </option>
            ))}
          </select>
          <FieldError message={errors.locationId?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="asset-tag">รหัสครุภัณฑ์</Label>
          <Input id="asset-tag" placeholder="เช่น COM-001" {...register('assetTag')} />
          <FieldError message={errors.assetTag?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="asset-serial">Serial Number</Label>
          <Input id="asset-serial" {...register('serialNumber')} />
          <FieldError message={errors.serialNumber?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="asset-model">รุ่น</Label>
          <Input id="asset-model" {...register('model')} />
          <FieldError message={errors.model?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="asset-purchase-date">วันที่ซื้อ</Label>
          <Input id="asset-purchase-date" type="date" {...register('purchaseDate')} />
          <FieldError message={errors.purchaseDate?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="asset-cpu">CPU</Label>
          <Input id="asset-cpu" {...register('cpu')} />
          <FieldError message={errors.cpu?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="asset-ram">RAM (GB)</Label>
          <Input id="asset-ram" type="number" min={1} {...register('ramGb')} />
          <FieldError message={errors.ramGb?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="asset-storage-type">ประเภทหน่วยจัดเก็บ</Label>
          <Input id="asset-storage-type" {...register('storageType')} />
          <FieldError message={errors.storageType?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="asset-storage-gb">ความจุ (GB)</Label>
          <Input id="asset-storage-gb" type="number" min={1} {...register('storageGb')} />
          <FieldError message={errors.storageGb?.message} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" data-testid="asset-form-submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังบันทึก...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
