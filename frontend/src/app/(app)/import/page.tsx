'use client';

import * as React from 'react';

import { ImportLogTable } from '@/components/import/import-log-table';
import { ImportUploader } from '@/components/import/import-uploader';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { useImportLogs } from '@/hooks/useImport';
import { useSession } from '@/hooks/useSession';
import { has, isAdmin } from '@/lib/permissions';
import type { ListParams } from '@/lib/types';

const PAGE_LIMIT = 10;

export default function ImportPage() {
  const { user, isLoading: sessionLoading } = useSession();
  const canImport = has(user, 'import:run');
  const admin = isAdmin(user);

  const [page, setPage] = React.useState(1);
  // เรียก log เฉพาะ ADMIN — endpoint GET /api/import/logs เป็น admin เท่านั้น
  const { data, error, isLoading, mutate } = useImportLogs(
    { page, limit: PAGE_LIMIT } as ListParams,
    admin,
  );

  if (sessionLoading) {
    return <LoadingState label="กำลังตรวจสอบสิทธิ์การเข้าใช้งาน..." />;
  }

  if (!canImport && !admin) {
    return (
      <div data-testid="import-page" className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">นำเข้าข้อมูล</h1>
          <p className="text-muted-foreground">นำเข้าข้อมูลครุภัณฑ์จากไฟล์ BRAdmin</p>
        </div>
        <EmptyState
          title="ไม่มีสิทธิ์เข้าถึง"
          description="คุณไม่มีสิทธิ์นำเข้าข้อมูล (import:run)"
        />
      </div>
    );
  }

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div data-testid="import-page" className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">นำเข้าข้อมูล</h1>
        <p className="text-muted-foreground">
          นำเข้าข้อมูลครุภัณฑ์จากไฟล์ BRAdmin (CSV/XML)
        </p>
      </div>

      {canImport ? (
        <ImportUploader onImported={() => (admin ? void mutate() : undefined)} />
      ) : null}

      {admin ? (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">ประวัติการนำเข้า</h2>
            <p className="text-sm text-muted-foreground">บันทึกการนำเข้าล่าสุด</p>
          </div>

          {isLoading ? (
            <LoadingState />
          ) : error ? (
            <ErrorState
              title="โหลดประวัติไม่สำเร็จ"
              description={error instanceof Error ? error.message : undefined}
            />
          ) : items.length === 0 ? (
            <EmptyState
              title="ยังไม่มีประวัติการนำเข้า"
              description="อัปโหลดไฟล์ BRAdmin เพื่อเริ่มต้น"
            />
          ) : (
            <>
              <ImportLogTable logs={items} />

              <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  หน้า {data?.page ?? page} / {totalPages} — ทั้งหมด {total} รายการ
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="import-pagination-prev"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    ก่อนหน้า
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="import-pagination-next"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    ถัดไป
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
