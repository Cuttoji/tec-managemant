'use client';

import * as React from 'react';
import { toast } from 'sonner';

import { LoanerLoanForm } from '@/components/loaner/loaner-loan-form';
import { LoanerLoanTable } from '@/components/loaner/loaner-loan-table';
import { LoanerReturnForm } from '@/components/loaner/loaner-return-form';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useLoanerLoans } from '@/hooks/useLoanerLoans';
import { createLoanerLoan, returnLoanerLoan } from '@/hooks/useLoanerLoans';
import { useSession } from '@/hooks/useSession';
import { has } from '@/lib/permissions';
import type { LoanerLoan } from '@/lib/types';
import type { LoanerLoanInput, LoanerReturnInput } from '@/lib/validators';

export default function LoanerLoansPage() {
  const { user } = useSession();
  const canManage = has(user, 'loaner:manage');

  const { data, isLoading, error, mutate } = useLoanerLoans();
  const loans: LoanerLoan[] = data?.items ?? [];

  const [loanFormOpen, setLoanFormOpen] = React.useState(false);
  const [returnLoanId, setReturnLoanId] = React.useState<number | null>(null);

  async function handleCreate(values: LoanerLoanInput) {
    try {
      await createLoanerLoan(values);
      toast.success('สร้างรายการยืมสำเร็จ');
      setLoanFormOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'สร้างรายการยืมไม่สำเร็จ');
    }
  }

  async function handleReturn(values: LoanerReturnInput) {
    if (returnLoanId === null) return;
    try {
      await returnLoanerLoan(returnLoanId, values);
      toast.success('คืนเครื่องยืมสำเร็จ');
      setReturnLoanId(null);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'คืนเครื่องยืมไม่สำเร็จ');
    }
  }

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">ยืม-คืนเครื่องยืม</h1>
          <p className="text-muted-foreground">
            ติดตามครุภัณฑ์สำรองที่ให้ช่างยืมไปใช้งาน
          </p>
        </div>
        {canManage ? (
          <Button
            data-testid="loaner-loan-create-button"
            onClick={() => setLoanFormOpen(true)}
          >
            ยืมเครื่องยืมใหม่
          </Button>
        ) : null}
      </div>

      <LoanerLoanTable onReturn={(id) => setReturnLoanId(id)} />

      {canManage && (
        <Dialog open={loanFormOpen} onOpenChange={setLoanFormOpen}>
          <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-md overflow-y-auto">
            <DialogHeader>
              <DialogTitle>ยืมเครื่องยืม</DialogTitle>
              <DialogDescription>เลือกครุภัณฑ์และช่างผู้ยืม</DialogDescription>
            </DialogHeader>
            <LoanerLoanForm
              onSubmit={handleCreate}
              onCancel={() => setLoanFormOpen(false)}
            />
          </DialogContent>
        </Dialog>
      )}

      {returnLoanId !== null && (
        <Dialog open={returnLoanId !== null} onOpenChange={(open) => {
          if (!open) setReturnLoanId(null);
        }}>
          <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-md overflow-y-auto">
            <DialogHeader>
              <DialogTitle>คืนเครื่องยืม</DialogTitle>
              <DialogDescription>ยืนยันการคืนเครื่องยืม</DialogDescription>
            </DialogHeader>
            <LoanerReturnForm
              onSubmit={handleReturn}
              onCancel={() => setReturnLoanId(null)}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
