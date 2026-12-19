'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';

import {
  DEFAULT_MAINTENANCE_FILTERS,
  MaintenanceFilters,
  type MaintenanceFilterValues,
} from '@/components/maintenance/maintenance-filters';
import { MaintenanceForm } from '@/components/maintenance/maintenance-form';
import { MaintenanceTable } from '@/components/maintenance/maintenance-table';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { createMaintenance, useMaintenance } from '@/hooks/useMaintenance';
import { useSession } from '@/hooks/useSession';
import { isAdmin } from '@/lib/permissions';
import type { ListParams } from '@/lib/types';
import type { MaintenanceCreateInput } from '@/lib/validators';

const PAGE_LIMIT = 10;

export default function MaintenancePage() {
  const { user } = useSession();

  const [filters, setFilters] = React.useState<MaintenanceFilterValues>(
    DEFAULT_MAINTENANCE_FILTERS,
  );
  const [page, setPage] = React.useState(1);
  const [createOpen, setCreateOpen] = React.useState(false);

  const params: ListParams = {
    page,
    limit: PAGE_LIMIT,
    status: filters.status || undefined,
    dateFrom: filters.dateFrom || undefined,
    dateTo: filters.dateTo || undefined,
  };

  const { data, error, isLoading, mutate } = useMaintenance(params);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  function handleFilterChange(patch: Partial<MaintenanceFilterValues>) {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  }

  async function handleCreate(values: MaintenanceCreateInput) {
    try {
      await createMaintenance(values);
      toast.success('เปิดงานซ่อมสำเร็จ');
      setCreateOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'เปิดงานซ่อมไม่สำเร็จ');
    }
  }

  return (
    <div data-testid="maintenance-page" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">งานซ่อมบำรุง</h1>
          <p className="text-muted-foreground">ติดตามและจัดการงานซ่อมบำรุงครุภัณฑ์</p>
        </div>
        {isAdmin(user) ? (
          <Button
            data-testid="maintenance-create-button"
            onClick={() => setCreateOpen(true)}
          >
            <Plus />
            เปิดงานซ่อมใหม่
          </Button>
        ) : null}
      </div>

      <MaintenanceFilters value={filters} onChange={handleFilterChange} />

      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState
          title="โหลดข้อมูลไม่สำเร็จ"
          description={error instanceof Error ? error.message : undefined}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="ไม่พบงานซ่อม"
          description="ลองปรับตัวกรองหรือเปิดงานซ่อมใหม่"
        />
      ) : (
        <div className="space-y-4">
          <MaintenanceTable items={items} />

          <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              หน้า {data?.page ?? page} / {totalPages} — ทั้งหมด {total} รายการ
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                data-testid="maintenance-pagination-prev"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ก่อนหน้า
              </Button>
              <Button
                variant="outline"
                size="sm"
                data-testid="maintenance-pagination-next"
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
            <DialogTitle>เปิดงานซ่อมใหม่</DialogTitle>
            <DialogDescription>เลือกครุภัณฑ์และระบุรายละเอียดอาการ</DialogDescription>
          </DialogHeader>
          <MaintenanceForm
            onSubmit={handleCreate}
            onCancel={() => setCreateOpen(false)}
            onSuccess={() => setCreateOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
