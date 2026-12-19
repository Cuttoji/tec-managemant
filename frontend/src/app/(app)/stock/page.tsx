'use client';

import * as React from 'react';
import { ArrowLeftRight, PackagePlus, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';

import { AdjustForm } from '@/components/stock/adjust-form';
import { ReceiveForm } from '@/components/stock/receive-form';
import { StockBalancesTable } from '@/components/stock/stock-balances-table';
import { StockMovementsTable } from '@/components/stock/stock-movements-table';
import { TransferForm } from '@/components/stock/transfer-form';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useSession } from '@/hooks/useSession';
import {
  adjustStock,
  receiveStock,
  transferStock,
  useStockBalances,
  useStockLocations,
  useStockMovements,
} from '@/hooks/useStock';
import { has } from '@/lib/permissions';
import type {
  StockAdjustInput,
  StockReceiveInput,
  StockTransferInput,
} from '@/lib/validators';

const PAGE_SIZE = 20;

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

type ActionKind = 'receive' | 'transfer' | 'adjust' | null;

export default function StockPage() {
  const { user } = useSession();
  const canManage = has(user, 'stock:manage');

  const [locationId, setLocationId] = React.useState<number | undefined>(undefined);
  const [onlyLow, setOnlyLow] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [action, setAction] = React.useState<ActionKind>(null);

  const locations = useStockLocations();
  const balances = useStockBalances({ locationId, low: onlyLow });
  const movements = useStockMovements({ locationId, page, limit: PAGE_SIZE });

  const balanceItems = balances.data ?? [];
  const movementItems = movements.data?.items ?? [];
  const total = movements.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  async function refresh() {
    await Promise.all([balances.mutate(), movements.mutate()]);
  }

  async function handleReceive(values: StockReceiveInput) {
    try {
      await receiveStock(values);
      toast.success('รับเข้าสต็อกสำเร็จ');
      setAction(null);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'รับเข้าสต็อกไม่สำเร็จ');
    }
  }

  async function handleTransfer(values: StockTransferInput) {
    try {
      await transferStock(values);
      toast.success('โอนสต็อกสำเร็จ');
      setAction(null);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'โอนสต็อกไม่สำเร็จ');
    }
  }

  async function handleAdjust(values: StockAdjustInput) {
    try {
      await adjustStock(values);
      toast.success('ปรับยอดสต็อกสำเร็จ');
      setAction(null);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ปรับยอดสต็อกไม่สำเร็จ');
    }
  }

  return (
    <div data-testid="stock-page" className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">สต็อก</h1>
          <p className="text-muted-foreground">ยอดคงเหลือ เคลื่อนไหว และการจัดการสต็อก</p>
        </div>
        {canManage ? (
          <div className="flex flex-wrap gap-2">
            <Button data-testid="stock-receive-button" onClick={() => setAction('receive')}>
              <PackagePlus />
              รับเข้า
            </Button>
            <Button
              variant="outline"
              data-testid="stock-transfer-button"
              onClick={() => setAction('transfer')}
            >
              <ArrowLeftRight />
              โอน
            </Button>
            <Button
              variant="outline"
              data-testid="stock-adjust-button"
              onClick={() => setAction('adjust')}
            >
              <SlidersHorizontal />
              ปรับยอด
            </Button>
          </div>
        ) : null}
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-full max-w-xs space-y-1.5">
            <Label htmlFor="stock-location-filter">กรองตามที่เก็บ</Label>
            <select
              id="stock-location-filter"
              data-testid="stock-location-filter"
              className={selectClassName}
              value={locationId ?? ''}
              onChange={(event) => {
                const value = event.target.value;
                setLocationId(value === '' ? undefined : Number(value));
                setPage(1);
              }}
            >
              <option value="">ทุกที่เก็บ</option>
              {(locations.data ?? []).map((location) => (
                <option key={location.id} value={String(location.id)}>
                  {location.name}
                  {location.type === 'CENTRAL' ? ' (คลังกลาง)' : ''}
                </option>
              ))}
            </select>
          </div>
          <label className="flex cursor-pointer items-center gap-2 pb-2 text-sm">
            <input
              type="checkbox"
              data-testid="stock-low-filter"
              checked={onlyLow}
              onChange={(event) => setOnlyLow(event.target.checked)}
            />
            เฉพาะใกล้หมด
          </label>
        </div>

        {balances.isLoading ? (
          <LoadingState label="กำลังโหลดยอดคงเหลือ..." />
        ) : balances.error ? (
          <ErrorState
            title="โหลดยอดคงเหลือไม่สำเร็จ"
            description={balances.error instanceof Error ? balances.error.message : undefined}
          />
        ) : balanceItems.length === 0 ? (
          <EmptyState title="ไม่มียอดคงเหลือ" description="ยังไม่มีข้อมูลสต็อกตามเงื่อนไขที่เลือก" />
        ) : (
          <StockBalancesTable balances={balanceItems} />
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">สมุดเคลื่อนไหว</h2>
        {movements.isLoading ? (
          <LoadingState label="กำลังโหลดสมุดเคลื่อนไหว..." />
        ) : movements.error ? (
          <ErrorState
            title="โหลดสมุดเคลื่อนไหวไม่สำเร็จ"
            description={movements.error instanceof Error ? movements.error.message : undefined}
          />
        ) : movementItems.length === 0 ? (
          <EmptyState title="ยังไม่มีการเคลื่อนไหว" />
        ) : (
          <>
            <StockMovementsTable movements={movementItems} />
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                หน้า {page} / {totalPages} ({total.toLocaleString('th-TH')} รายการ)
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="stock-movements-prev"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  ก่อนหน้า
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="stock-movements-next"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  ถัดไป
                </Button>
              </div>
            </div>
          </>
        )}
      </section>

      <Dialog open={action === 'receive'} onOpenChange={(open) => setAction(open ? 'receive' : null)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>รับเข้าสต็อก</DialogTitle>
            <DialogDescription>รับวัสดุ/อะไหล่เข้าที่เก็บที่เลือก</DialogDescription>
          </DialogHeader>
          <ReceiveForm onSubmit={handleReceive} onCancel={() => setAction(null)} />
        </DialogContent>
      </Dialog>

      <Dialog
        open={action === 'transfer'}
        onOpenChange={(open) => setAction(open ? 'transfer' : null)}
      >
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>โอนสต็อก</DialogTitle>
            <DialogDescription>โอนวัสดุ/อะไหล่ระหว่างที่เก็บ</DialogDescription>
          </DialogHeader>
          <TransferForm onSubmit={handleTransfer} onCancel={() => setAction(null)} />
        </DialogContent>
      </Dialog>

      <Dialog open={action === 'adjust'} onOpenChange={(open) => setAction(open ? 'adjust' : null)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>ปรับยอดสต็อก</DialogTitle>
            <DialogDescription>ปรับยอดคงเหลือด้วยเหตุผลที่ชัดเจน</DialogDescription>
          </DialogHeader>
          <AdjustForm onSubmit={handleAdjust} onCancel={() => setAction(null)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
