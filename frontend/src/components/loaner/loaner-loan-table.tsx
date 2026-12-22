'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { Separator } from '@/components/ui/separator';
import { useLoanerLoans } from '@/hooks/useLoanerLoans';
import type { LoanerLoan } from '@/lib/types';
import { cn } from '@/lib/utils';

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, string> = {
    LOANED: 'bg-amber-100 text-amber-800 border-amber-200',
    RETURNED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    OVERDUE: 'bg-destructive text-destructive-foreground border-destructive',
  };
  const labels: Record<string, string> = {
    LOANED: 'ยืมอยู่',
    RETURNED: 'คืนแล้ว',
    OVERDUE: 'เกินกำหนด',
  };
  return (
    <Badge variant="secondary" className={cn('text-xs border', variants[status])}>
      {labels[status] ?? status}
    </Badge>
  );
}

export function LoanerLoanTable({
  onReturn,
}: {
  onReturn: (loanId: number) => void;
}) {
  const { data, isLoading, error } = useLoanerLoans();
  const loans: LoanerLoan[] = data?.items ?? [];

  if (isLoading) return <LoadingState />;
  if (error) {
    return (
      <ErrorState
        title="โหลดรายการยืมเครื่องยืมไม่สำเร็จ"
        description={error instanceof Error ? error.message : undefined}
      />
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>รายการยืมเครื่องยืม</CardTitle>
      </CardHeader>
      <CardContent>
        {loans.length === 0 ? (
          <EmptyState title="ยังไม่มีรายการยืมเครื่องยืม" description="สร้างรายการยืมใหม่ได้จากปุ่มด้านล่าง" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left pb-2 text-muted-foreground text-xs">วันที่ยืม</th>
                  <th className="text-left pb-2 text-muted-foreground text-xs">ครุภัณฑ์</th>
                  <th className="text-left pb-2 text-muted-foreground text-xs">ช่างผู้ยืม</th>
                  <th className="text-center pb-2 text-muted-foreground text-xs">สถานะ</th>
                  <th className="text-center pb-2 text-muted-foreground text-xs">ครบกำหนดคืน</th>
                  <th className="text-left pb-2 text-muted-foreground text-xs">ผู้ดำเนินการ</th>
                  <th className="text-right pb-2 text-muted-foreground text-xs">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {loans.map((loan) => {
                  const overdue =
                    loan.status === 'LOANED' &&
                    loan.dueDate &&
                    new Date(loan.dueDate) < new Date();
                  return (
                    <tr key={loan.id} className="border-b border-border last:border-0">
                      <td className="py-2">
                        {new Date(loan.loanedAt).toLocaleDateString('th-TH', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-2">
                        {loan.asset.assetTag ?? `#${loan.asset.id}`}{' — '}
                        {loan.asset.model ?? ''}
                      </td>
                      <td className="py-2">{loan.technician.name}</td>
                      <td className="py-2 text-center">
                        <StatusBadge status={overdue ? 'OVERDUE' : loan.status} />
                      </td>
                      <td className="py-2 text-center">
                        {loan.dueDate ? new Date(loan.dueDate).toLocaleDateString('th-TH') : '—'}
                      </td>
                      <td className="py-2">{loan.createdByUser.name}</td>
                      <td className="py-2 text-right">
                        {loan.status === 'LOANED' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onReturn(loan.id)}
                            data-testid={`loaner-return-button-${loan.id}`}
                          >
                            คืนเครื่อง
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
