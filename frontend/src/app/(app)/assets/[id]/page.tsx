'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';

import { AssetForm, toAssetFormValues } from '@/components/assets/asset-form';
import { ASSET_TYPE_LABELS } from '@/components/assets/asset-table';
import { PageCounterPanel } from '@/components/assets/page-counter-panel';
import { QrCodeGenerator } from '@/components/QrCode';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  approveAsset,
  rejectAsset,
  retireAsset,
  updateAsset,
  useAsset,
} from '@/hooks/useAssets';
import { useSession } from '@/hooks/useSession';
import { has, isAdmin } from '@/lib/permissions';
import type { AssetInput } from '@/lib/validators';

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('th-TH');
}

export default function AssetDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const { user } = useSession();
  const { data: asset, error, isLoading, mutate } = useAsset(id);

  const [editOpen, setEditOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [qrcodeOpen, setQrcodeOpen] = React.useState(false);

  if (!asset) {
    return <EmptyState title="ไม่พบครุภัณฑ์" description="ครุภัณฑ์นี้อาจถูกลบไปแล้ว" />;
  }

  const qrcodeValue = `${asset.assetTag ?? 'N/A'} | ${asset.serialNumber ?? 'N/A'} | ${asset.type ?? 'N/A'}`;

  async function runAction(action: () => Promise<unknown>, successMessage: string) {
    setBusy(true);
    try {
      await action();
      toast.success(successMessage);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ดำเนินการไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  async function handleQrcode() {
    if (!asset) return;
    setBusy(true);
    try {
      let qrcodeValue: string;
      if (has(user, 'asset:edit') || isAdmin(user)) {
        // เทคนิค/แอดมิน: ดูข้อมูลครบถ้วน
        qrcodeValue = `${asset.assetTag ?? 'N/A'} | ${asset.serialNumber ?? 'N/A'} | ${asset.type ?? 'N/A'}`;
      } else {
        // ลูกค้า/ผู้เยี่ยมชม: ดูข้อมูลพื้นฐานเท่านั้น
        qrcodeValue = `${asset.assetTag ?? 'N/A'} | ${asset.type ?? 'N/A'}`;
      }
      setQrcodeOpen(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ดำเนินการไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdate(values: AssetInput) {
    if (!asset) return;
    try {
      await updateAsset(asset.id, values);
      toast.success('บันทึกการแก้ไขสำเร็จ');
      setEditOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ');
    }
  }

  if (isLoading) return <LoadingState />;
  if (error) {
    return (
      <ErrorState
        title="โหลดข้อมูลไม่สำเร็จ"
        description={error instanceof Error ? error.message : undefined}
      />
    );
  }
  if (!asset) {
    return <EmptyState title="ไม่พบครุภัณฑ์" description="ครุภัณฑ์นี้อาจถูกลบไปแล้ว" />;
  }

  const infoRows: { label: string; value: React.ReactNode }[] = [
    { label: 'รหัสครุภัณฑ์', value: asset.assetTag ?? '—' },
    { label: 'ประเภท', value: ASSET_TYPE_LABELS[asset.type] ?? asset.type },
    { label: 'ยี่ห้อ', value: asset.brand ?? '—' },
    { label: 'รุ่น', value: asset.model ?? '—' },
    { label: 'Serial Number', value: asset.serialNumber ?? '—' },
    { label: 'ที่ตั้ง', value: asset.location?.name ?? '—' },
    { label: 'CPU', value: asset.cpu ?? '—' },
    { label: 'RAM (GB)', value: asset.ramGb ?? '—' },
    { label: 'ประเภทหน่วยจัดเก็บ', value: asset.storageType ?? '—' },
    { label: 'ความจุ (GB)', value: asset.storageGb ?? '—' },
    { label: 'วันที่ซื้อ', value: formatDate(asset.purchaseDate) },
    { label: 'สถานะ', value: asset.isActive ? 'ใช้งาน' : 'ไม่ใช้งาน' },
    { label: 'รอตรวจสอบ', value: asset.needsReview ? 'ใช่' : 'ไม่' },
    { label: 'อนุมัติเมื่อ', value: formatDate(asset.approvedAt) },
    { label: 'ปฏิเสธเมื่อ', value: formatDate(asset.rejectedAt) },
    { label: 'ปลดระวางเมื่อ', value: formatDate(asset.retiredAt) },
  ];

  return (
    <div data-testid="asset-detail-page" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">
            {asset.assetTag ?? `ครุภัณฑ์ #${asset.id}`}
          </h1>
          <p className="text-muted-foreground">
            {ASSET_TYPE_LABELS[asset.type] ?? asset.type}
            {asset.needsReview ? ' — รอตรวจสอบ' : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {has(user, 'asset:edit') ? (
            <Button
              variant="outline"
              data-testid="asset-edit-button"
              onClick={() => setEditOpen(true)}
            >
              แก้ไข
            </Button>
          ) : null}

          {has(user, 'asset:approve') && asset.needsReview ? (
            <>
              <Button
                data-testid="asset-approve-button"
                disabled={busy}
                onClick={() =>
                  runAction(() => approveAsset(asset.id), 'อนุมัติครุภัณฑ์สำเร็จ')
                }
              >
                อนุมัติ
              </Button>
              <Button
                variant="destructive"
                data-testid="asset-reject-button"
                disabled={busy}
                onClick={() =>
                  runAction(() => rejectAsset(asset.id), 'ปฏิเสธครุภัณฑ์สำเร็จ')
                }
              >
                ปฏิเสธ
              </Button>
            </>
          ) : null}

          {has(user, 'asset:retire') ? (
            <Button
              variant="destructive"
              data-testid="asset-retire-button"
              disabled={busy || !asset.isActive}
              onClick={() =>
                runAction(() => retireAsset(asset.id), 'ปลดระวางครุภัณฑ์สำเร็จ')
              }
            >
              ปลดระวาง
            </Button>
          ) : null}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>ข้อมูลครุภัณฑ์</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {infoRows.map((row) => (
              <div key={row.label} className="space-y-0.5">
                <dt className="text-sm text-muted-foreground">{row.label}</dt>
                <dd className="text-sm font-medium">{row.value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <QrCodeGenerator value={qrcodeValue} width={300} height={300} />

      <PageCounterPanel assetId={asset.id} />

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>แก้ไขครุภัณฑ์</DialogTitle>
            <DialogDescription>ปรับปรุงข้อมูลครุภัณฑ์</DialogDescription>
          </DialogHeader>
          <AssetForm
            defaultValues={toAssetFormValues(asset)}
            submitLabel="บันทึก"
            onSubmit={handleUpdate}
            onCancel={() => setEditOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
