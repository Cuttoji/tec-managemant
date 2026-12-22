'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';

import { CompleteForm, EditDetailsForm } from '@/components/maintenance/complete-form';
import { ComponentsPanel } from '@/components/maintenance/components-panel';
import { MaintenanceHistoryTimeline } from '@/components/maintenance/maintenance-history-timeline';
import { MaintenanceImagesPanel } from '@/components/maintenance/maintenance-images-panel';
import {
  formatDateTime,
  MaintenanceStatusBadge,
} from '@/components/maintenance/maintenance-table';
import { ReviewForm } from '@/components/maintenance/review-form';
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
  claimMaintenance,
  completeMaintenance,
  reviewMaintenance,
  updateMaintenanceDetails,
  useMaintenanceDetail,
  useMaintenanceHistory,
  maintenanceStockUse,
  maintenanceStockReturn,
} from '@/hooks/useMaintenance';
import { useSession } from '@/hooks/useSession';
import { has, isAdmin } from '@/lib/permissions';
import type {
  MaintenanceCompleteInput,
  MaintenanceEditInput,
  MaintenanceReviewInput,
} from '@/lib/validators';
import { StockUseForm } from '@/components/maintenance/stock-use-form';
import { StockReturnForm } from '@/components/maintenance/stock-return-form';
import { StockMovementsPanel } from '@/components/maintenance/stock-movements-panel';

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('th-TH');
}

export default function MaintenanceDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const { user } = useSession();
  const { data: log, error, isLoading, mutate } = useMaintenanceDetail(id);
  const {
    data: history,
    error: historyError,
    isLoading: historyLoading,
  } = useMaintenanceHistory(id);

  const [claimBusy, setClaimBusy] = React.useState(false);
  const [completeOpen, setCompleteOpen] = React.useState(false);
  const [editOpen, setEditOpen] = React.useState(false);
  const [reviewOpen, setReviewOpen] = React.useState(false);
  const [reviewApproved, setReviewApproved] = React.useState(true);
  const [stockUseOpen, setStockUseOpen] = React.useState(false);
  const [stockReturnOpen, setStockReturnOpen] = React.useState(false);

  async function runClaim() {
    if (!log) return;
    setClaimBusy(true);
    try {
      await claimMaintenance(log.id);
      toast.success('รับงานซ่อมสำเร็จ');
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'รับงานไม่สำเร็จ');
    } finally {
      setClaimBusy(false);
    }
  }

  async function handleComplete(values: MaintenanceCompleteInput) {
    if (!log) return;
    try {
      await completeMaintenance(log.id, values);
      toast.success('ปิดงานซ่อมสำเร็จ');
      setCompleteOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ปิดงานไม่สำเร็จ');
    }
  }

  async function handleEdit(values: MaintenanceEditInput) {
    if (!log) return;
    try {
      await updateMaintenanceDetails(log.id, values);
      toast.success('บันทึกการแก้ไขสำเร็จ');
      setEditOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ');
    }
  }

  async function handleReview(values: MaintenanceReviewInput) {
    if (!log) return;
    try {
      await reviewMaintenance(log.id, values);
      toast.success(values.approved ? 'อนุมัติงานสำเร็จ' : 'ตีกลับงานสำเร็จ');
      setReviewOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ดำเนินการไม่สำเร็จ');
    }
  }

  async function handleStockUse(values: Parameters<typeof maintenanceStockUse>[1]) {
    if (!log) return;
    try {
      await maintenanceStockUse(log.id, values);
      toast.success('เบิกวัสดุสำเร็จ');
      setStockUseOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'เบิกวัสดุไม่สำเร็จ');
    }
  }

  async function handleStockReturn(values: Parameters<typeof maintenanceStockReturn>[1]) {
    if (!log) return;
    try {
      await maintenanceStockReturn(log.id, values);
      toast.success('คืนวัสดุสำเร็จ');
      setStockReturnOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'คืนวัสดุไม่สำเร็จ');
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
  if (!log) {
    return <EmptyState title="ไม่พบงานซ่อม" description="งานซ่อมนี้อาจถูกลบไปแล้ว" />;
  }

  const isAssignedTech =
    log.technician != null && user != null && String(log.technician.id) === user.id;

  const canClaim =
    log.status === 'OPEN' && log.technicianId == null && has(user, 'maintenance:claim');
  // backend บังคับ technicianId === user.id → ปิดงานได้เฉพาะช่างผู้รับเท่านั้น
  const canComplete =
    log.status === 'IN_PROGRESS' &&
    has(user, 'maintenance:complete') &&
    isAssignedTech;
  const canReview = log.status === 'COMPLETED' && isAdmin(user);
  const canEdit = has(user, 'maintenance:edit') && (isAdmin(user) || isAssignedTech);
  const canStockUse =
    (log.status === 'OPEN' || log.status === 'IN_PROGRESS') &&
    (has(user, 'stock:manage') ||
      (has(user, 'maintenance:complete') && isAssignedTech));
  const canStockReturn =
    log.status === 'COMPLETED' &&
    (has(user, 'stock:manage') ||
      (has(user, 'maintenance:complete') && isAssignedTech));

  const infoRows: { label: string; value: React.ReactNode }[] = [
    {
      label: 'ครุภัณฑ์',
      value: log.asset
        ? `${log.asset.assetTag ?? `#${log.asset.id}`}${log.asset.model ? ` — ${log.asset.model}` : ''}`
        : '—',
    },
    { label: 'ที่ตั้ง', value: log.asset?.location?.name ?? '—' },
    { label: 'ผู้แจ้ง', value: log.dispatcher?.name ?? '—' },
    { label: 'ชื่อผู้แจ้ง', value: log.requesterName ?? '—' },
    { label: 'ช่องทางติดต่อผู้แจ้ง', value: log.requesterContact ?? '—' },
    { label: 'ช่างผู้รับ', value: log.technician?.name ?? '—' },
    { label: 'ผู้ตรวจสอบ', value: log.reviewer?.name ?? '—' },
    { label: 'วันที่แจ้ง', value: formatDateTime(log.createdAt) },
    { label: 'วันที่รับงาน', value: formatDateTime(log.claimedAt) },
    { label: 'วันที่ปิดงาน', value: formatDateTime(log.completedAt) },
    { label: 'วันที่ตรวจสอบ', value: formatDateTime(log.reviewedAt) },
  ];

  const detailRows: { label: string; value: React.ReactNode }[] = [
    { label: 'รายละเอียดอาการ', value: log.issueDetails ?? '—' },
    { label: 'อาการที่พบ', value: log.symptom ?? '—' },
    { label: 'รายละเอียดการซ่อม', value: log.repairDetails ?? '—' },
    {
      label: 'ค่าใช้จ่าย',
      value: log.cost == null ? '—' : new Intl.NumberFormat('th-TH', {
        style: 'currency', currency: 'THB',
      }).format(Number(log.cost)),
    },
    { label: 'ยี่ห้อ', value: log.asset?.brand ?? '—' },
    { label: 'วันที่เปลี่ยนอะไหล่', value: formatDate(log.partReplacedAt) },
    { label: 'จำนวนหน้ารวมตอนซ่อม', value: log.totalPageAtRepair ?? '—' },
    { label: 'บันทึกการตรวจสอบ', value: log.reviewNotes ?? '—' },
  ];

  if (log.usedLoaner) {
    detailRows.push(
      {
        label: 'เครื่องยืม',
        value: log.loanerAsset
          ? `${log.loanerAsset.assetTag ?? `#${log.loanerAsset.id}`}${log.loanerAsset.model ? ` — ${log.loanerAsset.model}` : ''}`
          : '—',
      },
      { label: 'หน้าเริ่มต้น (เครื่องยืม)', value: log.loanerPageStart ?? '—' },
      { label: 'หน้าสิ้นสุด (เครื่องยืม)', value: log.loanerPageEnd ?? '—' },
    );
  }

  return (
    <div data-testid="maintenance-detail-page" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-3 text-2xl font-semibold">
            งานซ่อม #{log.id}
            <MaintenanceStatusBadge status={log.status} />
          </h1>
          <p className="text-muted-foreground">
            {log.asset
              ? `${log.asset.assetTag ?? `#${log.asset.id}`}${log.asset.model ? ` — ${log.asset.model}` : ''}`
              : 'ไม่ทราบครุภัณฑ์'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canClaim ? (
            <Button
              data-testid="maintenance-claim-button"
              disabled={claimBusy}
              onClick={runClaim}
            >
              รับงาน
            </Button>
          ) : null}

          {canComplete ? (
            <Button
              data-testid="maintenance-complete-button"
              onClick={() => setCompleteOpen(true)}
            >
              ปิดงาน
            </Button>
          ) : null}

          {canReview ? (
            <>
              <Button
                data-testid="maintenance-approve-button"
                onClick={() => {
                  setReviewApproved(true);
                  setReviewOpen(true);
                }}
              >
                อนุมัติ
              </Button>
              <Button
                variant="destructive"
                data-testid="maintenance-reject-button"
                onClick={() => {
                  setReviewApproved(false);
                  setReviewOpen(true);
                }}
              >
                ตีกลับ
              </Button>
            </>
          ) : null}

          {canEdit ? (
            <Button
              variant="outline"
              data-testid="maintenance-edit-button"
              onClick={() => setEditOpen(true)}
            >
              แก้ไขรายละเอียด
            </Button>
          ) : null}

          {canStockUse ? (
            <Button
              data-testid="maintenance-stock-use-button"
              onClick={() => setStockUseOpen(true)}
            >
              เบิกวัสดุ
            </Button>
          ) : null}

          {canStockReturn ? (
            <Button variant="outline" data-testid="maintenance-stock-return-button" onClick={() => setStockReturnOpen(true)}>
              คืนวัสดุ
            </Button>
          ) : null}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>ข้อมูลงานซ่อม</CardTitle>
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

      <Card>
        <CardHeader>
          <CardTitle>รายละเอียดการซ่อม</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {detailRows.map((row) => (
              <div key={row.label} className="space-y-0.5">
                <dt className="text-sm text-muted-foreground">{row.label}</dt>
                <dd className="whitespace-pre-wrap text-sm font-medium">{row.value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>อะไหล่ที่ใช้</CardTitle>
        </CardHeader>
        <CardContent>
          <ComponentsPanel maintenanceId={log.id} canEdit={canEdit} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>รูปภาพประกอบ</CardTitle>
        </CardHeader>
        <CardContent>
          <MaintenanceImagesPanel
            maintenanceId={log.id}
            images={log.images ?? []}
            canEdit={canEdit}
            onChanged={mutate}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>ประวัติการดำเนินการ</CardTitle>
        </CardHeader>
        <CardContent>
          <MaintenanceHistoryTimeline
            items={history?.items ?? []}
            isLoading={historyLoading}
            hasError={Boolean(historyError)}
          />
        </CardContent>
      </Card>

      <Dialog open={completeOpen} onOpenChange={setCompleteOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>ปิดงานซ่อม</DialogTitle>
            <DialogDescription>กรอกรายละเอียดการซ่อมก่อนปิดงาน</DialogDescription>
          </DialogHeader>
          <CompleteForm
            onSubmit={handleComplete}
            onCancel={() => setCompleteOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>แก้ไขรายละเอียดการซ่อม</DialogTitle>
            <DialogDescription>ปรับปรุงข้อมูลรายละเอียดการซ่อม</DialogDescription>
          </DialogHeader>
          <EditDetailsForm
            log={log}
            onSubmit={handleEdit}
            onCancel={() => setEditOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{reviewApproved ? 'อนุมัติงานซ่อม' : 'ตีกลับงานซ่อม'}</DialogTitle>
            <DialogDescription>
              {reviewApproved
                ? 'ยืนยันการอนุมัติงานซ่อมนี้'
                : 'งานจะกลับไปสถานะเปิดงานและล้างข้อมูลการซ่อม'}
            </DialogDescription>
          </DialogHeader>
          <ReviewForm
            approved={reviewApproved}
            onSubmit={handleReview}
            onCancel={() => setReviewOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <StockMovementsPanel maintenanceId={log.id} />

      <Dialog open={stockUseOpen} onOpenChange={setStockUseOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>เบิกวัสดุสำหรับงานซ่อม</DialogTitle>
            <DialogDescription>เลือกวัสดุ/อะไหล่และจำนวนที่ต้องการเบิกจากคลัง</DialogDescription>
          </DialogHeader>
          <StockUseForm
            onSubmit={async (values) => {
              await maintenanceStockUse(log.id, values);
            }}
            onCancel={() => setStockUseOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={stockReturnOpen} onOpenChange={setStockReturnOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>คืนวัสดุเข้าคลัง</DialogTitle>
            <DialogDescription>คืนวัสดุที่เหลือจากงานซ่อมกลับเข้าคลัง</DialogDescription>
          </DialogHeader>
          <StockReturnForm
            onSubmit={async (values) => {
              await maintenanceStockReturn(log.id, values);
            }}
            onCancel={() => setStockReturnOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
