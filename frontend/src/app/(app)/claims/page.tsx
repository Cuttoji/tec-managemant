'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';

import { ClaimForm } from '@/components/claims/claim-form';
import { ClaimTable } from '@/components/claims/claim-table';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useSession } from '@/hooks/useSession';
import { createClaim, updateClaim, useClaims } from '@/hooks/useStock';
import { ApiError } from '@/lib/api';
import { has } from '@/lib/permissions';
import type { ClaimRecord } from '@/lib/types';
import { CLAIM_STATUSES, type ClaimInput } from '@/lib/validators';

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'รอดำเนินการ',
  RECEIVED: 'รับแล้ว',
  REJECTED: 'ตีกลับ',
};

export default function ClaimsPage() {
  const { user } = useSession();
  const canManage = has(user, 'stock:manage');

  const [status, setStatus] = React.useState<string>('');
  const [createOpen, setCreateOpen] = React.useState(false);
  const [rejecting, setRejecting] = React.useState<ClaimRecord | null>(null);

  const { data, error, isLoading, mutate } = useClaims({ status: status || undefined });
  const items = data ?? [];

  async function handleCreate(values: ClaimInput) {
    try {
      await createClaim(values);
      toast.success('บันทึกการเคลมสำเร็จ');
      setCreateOpen(false);
      await mutate();
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        toast.error('ไม่พบอะไหล่ที่เลือก');
      } else {
        toast.error(err instanceof Error ? err.message : 'บันทึกการเคลมไม่สำเร็จ');
      }
    }
  }

  async function handleReceive(claim: ClaimRecord) {
    try {
      await updateClaim(claim.id, { status: 'RECEIVED' });
      toast.success('รับของจากเคลมแล้ว และเพิ่มเข้าคลังกลางเรียบร้อย');
      await mutate();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        toast.error('เคลมนี้ถูกประมวลผลแล้ว');
      } else {
        toast.error(err instanceof Error ? err.message : 'อัปเดตสถานะไม่สำเร็จ');
      }
    }
  }

  async function handleReject() {
    if (!rejecting) return;
    try {
      await updateClaim(rejecting.id, { status: 'REJECTED' });
      toast.success('ตีกลับเคลมแล้ว');
      setRejecting(null);
      await mutate();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        toast.error('เคลมนี้ถูกประมวลผลแล้ว');
      } else {
        toast.error(err instanceof Error ? err.message : 'อัปเดตสถานะไม่สำเร็จ');
      }
    }
  }

  return (
    <div data-testid="claims-page" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">เคลม</h1>
          <p className="text-muted-foreground">บันทึกการส่งเคลมอะไหล่กับผู้ขาย</p>
        </div>
        {canManage ? (
          <Button data-testid="claim-add-button" onClick={() => setCreateOpen(true)}>
            <Plus />
            เพิ่มการเคลม
          </Button>
        ) : null}
      </div>

      <div className="w-full max-w-xs space-y-1.5">
        <Label htmlFor="claim-status-filter">กรองตามสถานะ</Label>
        <select
          id="claim-status-filter"
          data-testid="claim-status-filter"
          className={selectClassName}
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">ทุกสถานะ</option>
          {CLAIM_STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABEL[value]}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState
          title="โหลดข้อมูลไม่สำเร็จ"
          description={error instanceof Error ? error.message : undefined}
        />
      ) : items.length === 0 ? (
        <EmptyState title="ยังไม่มีการเคลม" description="เพิ่มการเคลมเมื่อส่งอะไหล่คืนผู้ขาย" />
      ) : (
        <ClaimTable
          claims={items}
          canManage={canManage}
          onReceive={handleReceive}
          onReject={setRejecting}
        />
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>เพิ่มการเคลม</DialogTitle>
            <DialogDescription>บันทึกการส่งเคลมอะไหล่ให้ผู้ขาย</DialogDescription>
          </DialogHeader>
          <ClaimForm onSubmit={handleCreate} onCancel={() => setCreateOpen(false)} />
        </DialogContent>
      </Dialog>

      <Dialog
        open={rejecting !== null}
        onOpenChange={(open) => {
          if (!open) setRejecting(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ตีกลับเคลม</DialogTitle>
            <DialogDescription>
              ยืนยันการตีกลับเคลม “{rejecting?.claimNo}” สถานะจะถูกเปลี่ยนเป็นตีกลับและไม่เพิ่มสต็อก
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>
              ยกเลิก
            </Button>
            <Button
              variant="destructive"
              data-testid="claim-reject-confirm"
              onClick={handleReject}
            >
              ตีกลับ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
