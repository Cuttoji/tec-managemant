'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';

import { AssetFilters, DEFAULT_ASSET_FILTERS, type AssetFilterValues } from '@/components/assets/asset-filters';
import { AssetForm } from '@/components/assets/asset-form';
import { AssetTable } from '@/components/assets/asset-table';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAssets, createAsset } from '@/hooks/useAssets';
import { useLocations } from '@/hooks/useLocations';
import { useSession } from '@/hooks/useSession';
import { isAdmin } from '@/lib/permissions';
import type { ListParams } from '@/lib/types';
import type { AssetInput } from '@/lib/validators';

const PAGE_LIMIT = 10;

export default function AssetsPage() {
  const { user } = useSession();
  const { data: locations } = useLocations();

  const [filters, setFilters] = React.useState<AssetFilterValues>(DEFAULT_ASSET_FILTERS);
  const [debouncedQ, setDebouncedQ] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [createOpen, setCreateOpen] = React.useState(false);

  // debounce ช่องค้นหา แล้วกลับไปหน้า 1
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(filters.q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [filters.q]);

  const params: ListParams = {
    page,
    limit: PAGE_LIMIT,
    q: debouncedQ || undefined,
    type: filters.type || undefined,
    locationId: filters.locationId || undefined,
    needsReview: filters.needsReview ? true : undefined,
    isActive: filters.status === '' ? undefined : filters.status === 'true',
  };

  const { data, error, isLoading, mutate } = useAssets(params);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  function handleFilterChange(patch: Partial<AssetFilterValues>) {
    setFilters((prev) => ({ ...prev, ...patch }));
    if (!('q' in patch)) setPage(1);
  }

  async function handleCreate(values: AssetInput) {
    try {
      await createAsset(values);
      toast.success('เพิ่มครุภัณฑ์สำเร็จ');
      setCreateOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'เพิ่มครุภัณฑ์ไม่สำเร็จ');
    }
  }

  return (
    <div data-testid="assets-page" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">ครุภัณฑ์</h1>
          <p className="text-muted-foreground">จัดการข้อมูลครุภัณฑ์ทั้งหมดในระบบ</p>
        </div>
        {isAdmin(user) ? (
          <Button
            data-testid="asset-create-button"
            onClick={() => setCreateOpen(true)}
          >
            <Plus />
            เพิ่มครุภัณฑ์
          </Button>
        ) : null}
      </div>

      <AssetFilters
        value={filters}
        onChange={handleFilterChange}
        locations={locations ?? []}
      />

      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState
          title="โหลดข้อมูลไม่สำเร็จ"
          description={error instanceof Error ? error.message : undefined}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="ไม่พบครุภัณฑ์"
          description="ลองปรับตัวกรองหรือเพิ่มครุภัณฑ์ใหม่"
        />
      ) : (
        <div className="space-y-4">
          <AssetTable assets={items} />

          <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              หน้า {data?.page ?? page} / {totalPages} — ทั้งหมด {total} รายการ
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                data-testid="asset-pagination-prev"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ก่อนหน้า
              </Button>
              <Button
                variant="outline"
                size="sm"
                data-testid="asset-pagination-next"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                ถัดไป
              </Button>
            </div>
          </div>
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>เพิ่มครุภัณฑ์</DialogTitle>
            <DialogDescription>กรอกข้อมูลครุภัณฑ์ใหม่</DialogDescription>
          </DialogHeader>
          <AssetForm
            submitLabel="เพิ่มครุภัณฑ์"
            onSubmit={handleCreate}
            onCancel={() => setCreateOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
