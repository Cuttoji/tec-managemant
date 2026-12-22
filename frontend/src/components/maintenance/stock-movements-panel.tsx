'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  LoadingState,
  ErrorState,
  EmptyState,
} from '@/components/shared/states';
import { useStockMovements } from '@/hooks/useStock';
import type { StockMovement } from '@/lib/types';
import { cn } from '@/lib/utils';

function MovementTypeBadge({ type }: { type: string }) {
  const variants: Record<string, string> = {
    JOB_USE: 'bg-amber-100 text-amber-800 border-amber-200',
    JOB_RETURN: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    RECEIVE: 'bg-blue-100 text-blue-800 border-blue-200',
    TRANSFER_IN: 'bg-blue-100 text-blue-800 border-blue-200',
    TRANSFER_OUT: 'bg-amber-100 text-amber-800 border-amber-200',
    ADJUST: 'bg-slate-100 text-slate-800 border-slate-200',
    CLAIM_RECEIVE: 'bg-purple-100 text-purple-800 border-purple-200',
  };
  const labels: Record<string, string> = {
    JOB_USE: 'เบิกใช้ในงาน',
    JOB_RETURN: 'คืนเข้าคลัง',
    RECEIVE: 'รับเข้า',
    TRANSFER_IN: 'โอนเข้า',
    TRANSFER_OUT: 'โอนออก',
    ADJUST: 'ปรับยอด',
    CLAIM_RECEIVE: 'รับเคลม',
  };
  return (
    <Badge
      variant="secondary"
      className={cn('text-xs border', variants[type])}
    >
      {labels[type] ?? type}
    </Badge>
  );
}

export function StockMovementsPanel({
  maintenanceId,
}: {
  maintenanceId: number | string;
}) {
  const { data, isLoading, error } = useStockMovements({
    maintenanceId: Number(maintenanceId),
    page: 1,
    limit: 20,
  });
  const movements: StockMovement[] = data?.items ?? [];

  if (isLoading) return <LoadingState />;
  if (error) {
    return (
      <ErrorState
        title="โหลดรายการเคลื่อนไหวไม่สำเร็จ"
        description={error instanceof Error ? error.message : undefined}
      />
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>การเคลื่อนไหวสต็อกในงานนี้</CardTitle>
      </CardHeader>
      <CardContent>
        {movements.length === 0 ? (
          <EmptyState
            title="ยังไม่มีการเคลื่อนไหวสต็อก"
            description="เบิกหรือคืนวัสดุสำหรับงานซ่อมนี้จะปรากฏรายการที่นี่"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left pb-2 text-muted-foreground text-xs">วันที่</th>
                  <th className="text-left pb-2 text-muted-foreground text-xs">ประเภท</th>
                  <th className="text-left pb-2 text-muted-foreground text-xs">วัสดุ/อะไหล่</th>
                  <th className="text-right pb-2 text-muted-foreground text-xs">จำนวน</th>
                  <th className="text-right pb-2 text-muted-foreground text-xs">ยอดคงเหลือ</th>
                  <th className="text-left pb-2 text-muted-foreground text-xs">ผู้ดำเนินการ</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => (
                  <tr key={m.id} className="border-b border-border last:border-0">
                    <td className="py-2">
                      {new Date(m.createdAt).toLocaleDateString('th-TH', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-2"><MovementTypeBadge type={m.type} /></td>
                    <td className="py-2">
                      {m.part.code} — {m.part.name}
                    </td>
                    <td className="py-2 text-right font-medium">
                      {m.qty >= 0 ? '+' : ''}{m.qty}
                    </td>
                    <td className="py-2 text-right">{m.balanceAfter}</td>
                    <td className="py-2">{m.createdByUser.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
