'use client';

import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { AssetPicker } from '@/components/maintenance/asset-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAsset } from '@/hooks/useAssets';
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

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex items-start gap-3 px-3 py-2 rounded-lg border border-input bg-muted/50">
      <span className="flex-shrink-0 w-20 text-xs font-medium text-muted-foreground leading-none">
        {label}
      </span>
      <span className="text-sm">{value ?? '—'}</span>
    </div>
  );
}

/** Skeleton placeholder แทนข้อมูลที่กำลังโหลด */
function SkeletonRow({ label }: { label: string }) {
  return (
    <div className="flex items-start gap-3 px-3 py-2 rounded-lg border border-input bg-muted/50 animate-pulse">
      <span className="flex-shrink-0 w-20 text-xs font-medium text-muted-foreground leading-none">
        {label}
      </span>
      <span className="h-5 w-24 rounded-full bg-muted"></span>
    </div>
  );
}

/** แจ้งเตือนกรณีข้อมูลไม่เพียงพอ */
function InsufficientDataNotice({
  missing,
  onRetry,
}: {
  missing: string[];
  onRetry: () => void;
}) {
  return (
    <div
      data-testid="maintenance-insufficient-data"
      className="rounded-lg border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-800"
    >
      <p className="font-semibold mb-1">ข้อมูลครุภัณฑ์ไม่ครบถ้วน</p>
      <ul className="list-disc list-inside space-y-1 mb-2">
        {missing.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      <Button
        variant="outline"
        size="sm"
        onClick={onRetry}
        data-testid="maintenance-retry-button"
      >
        ลองโหลดใหม่
      </Button>
    </div>
  );
}

/** ฟอร์มเปิดงานซ่อมใหม่ (POST /api/maintenance) */
export function MaintenanceForm({
  onSubmit,
  onCancel,
  onSuccess,
}: {
  onSubmit: (values: MaintenanceCreateInput) => Promise<void>;
  onCancel?: () => void;
  /** เรียกหลังส่งสำเร็จ — หน้าปกติใช้สำหรับ mutate + reset ฟอร์ม */
  onSuccess?: () => void;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<MaintenanceCreateValues, unknown, MaintenanceCreateInput>({
    resolver: zodResolver(maintenanceCreateSchema),
    defaultValues: {
      assetId: '',
      issueDetails: '',
      requesterName: '',
      requesterContact: '',
      partsRequested: '',
    },
  });

  const assetIdRaw = useWatch({ control, name: 'assetId' });
  const assetId: number | '' = typeof assetIdRaw === 'number' ? assetIdRaw : '';

  // ดึงรายละเอียดครุภัณฑ์แบบเต็ม (รวม contract, location, pageCounters) เมื่อเลือกเครื่อง
  const { data: assetDetail, isLoading: assetLoading, error: assetError } = useAsset(
    assetId !== '' ? assetId : undefined,
  );

  const asset = assetDetail;
  const isPrinter = asset?.type === 'PRINTER';
  const latestPage = asset?.pageCounters?.[0]?.total ?? null;

  // ตรวจจับข้อมูลความสัมพันธ์ที่หายไป (ใช้แจ้งเตือนผู้ใช้ก่อนส่ง)
  const missingFields: string[] = [];
  if (asset && !asset.contract) missingFields.push('สัญญา');
  if (asset && !asset.location) missingFields.push('ที่ตั้ง');
  if (isPrinter && latestPage === null) missingFields.push('Total page (ยังไม่มีข้อมูลหน้ากระดาษ)');

  const handleFormSubmit = async () => {
    const values = getValues() as MaintenanceCreateInput;
    try {
      await onSubmit(values);
      onSuccess?.();
      reset({
        assetId: '',
        issueDetails: '',
        requesterName: '',
        requesterContact: '',
        partsRequested: '',
      });
    } catch {
      // onSubmit จะโยน ApiError ที่มีข้อความภาษาไทยแล้ว — ปล่อยให้ toast ในหน้าปกติจัดการ
    }
  };

  return (
    <form
      data-testid="maintenance-form"
      className={cn('space-y-4')}
      noValidate
      onSubmit={handleFormSubmit}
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

      {assetId !== '' && assetLoading && (
        <div className="space-y-1.5">
          <div className="px-3 py-2 rounded-lg border border-input bg-muted/50">
            <p className="text-xs font-medium text-muted-foreground mb-2">
              รายละเอียดครุภัณฑ์
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              <SkeletonRow label="สัญญา" />
              <SkeletonRow label="รุ่น" />
              <SkeletonRow label="ที่ตั้ง" />
              <SkeletonRow label="รหัสครุภัณฑ์" />
              <SkeletonRow label="Serial Number" />
              {isPrinter ? <SkeletonRow label="Total page" /> : null}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">กำลังโหลดข้อมูลครุภัณฑ์…</p>
        </div>
      )}

      {asset && !assetLoading && (
        <div className="space-y-1.5">
          <div className="px-3 py-2 rounded-lg border border-input bg-muted/50">
            <p className="text-xs font-medium text-muted-foreground mb-2">
              รายละเอียดครุภัณฑ์
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              <InfoRow label="สัญญา" value={asset.contract?.name ?? null} />
              <InfoRow label="รุ่น" value={asset.model ?? null} />
              <InfoRow label="ที่ตั้ง" value={asset.location?.name ?? null} />
              <InfoRow label="รหัสครุภัณฑ์" value={asset.assetTag ?? null} />
              <InfoRow label="Serial Number" value={asset.serialNumber ?? null} />
              {isPrinter ? (
                <InfoRow label="Total page (ล่าสุด)" value={String(latestPage)} />
              ) : null}
            </div>
          </div>
          {missingFields.length > 0 ? (
            <InsufficientDataNotice
              missing={missingFields}
              onRetry={() => {
                setValue('assetId', assetId, { shouldValidate: true });
              }}
            />
          ) : null}
        </div>
      )}

      {assetError && !asset && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <p className="font-semibold mb-1">โหลดข้อมูลครุภัณฑ์ไม่สำเร็จ</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setValue('assetId', assetId, { shouldValidate: true });
            }}
            data-testid="maintenance-retry-button"
          >
            ลองโหลดใหม่
          </Button>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="maintenance-issue-details">อาการเสีย *</Label>
        <textarea
          id="maintenance-issue-details"
          rows={4}
          className={cn(textareaClassName)}
          aria-invalid={errors.issueDetails ? 'true' : undefined}
          {...register('issueDetails')}
        />
        <FieldError message={errors.issueDetails?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="maintenance-parts-requested">อะไหล่เบิก</Label>
        <Input
          id="maintenance-parts-requested"
          placeholder="เช่น ตลับหมึก, ドラม, 롤เลอร์"
          aria-invalid={errors.partsRequested ? 'true' : undefined}
          {...register('partsRequested')}
        />
        <FieldError message={errors.partsRequested?.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="maintenance-requester-name">ชื่อผู้แจ้ง</Label>
          <Input id="maintenance-requester-name" {...register('requesterName')} />
          <FieldError message={errors.requesterName?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="maintenance-requester-contact">ช่องทางติดต่อผู้แจ้ง</Label>
          <Input id="maintenance-requester-contact" {...register('requesterContact')} />
          <FieldError message={errors.requesterContact?.message} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button
          type="submit"
          data-testid="maintenance-form-submit"
          disabled={isSubmitting || assetLoading}
        >
          {isSubmitting ? 'กำลังบันทึก...' : assetLoading ? 'กำลังโหลดข้อมูล...' : 'เปิดงานซ่อม'}
        </Button>
      </div>
    </form>
  );
}
