'use client';

import useSWR from 'swr';

import { api } from '@/lib/api';
import type { LoanerLoan, LoanerStats, Paginated } from '@/lib/types';
import type { LoanerLoanInput, LoanerReturnInput } from '@/lib/validators';
import { toQuery } from '@/hooks/useStock';

/** GET /api/loaner-loans (auth) — list loaner loans with optional status filter + pagination */
export function useLoanerLoans(options: {
  status?: 'LOANED' | 'RETURNED' | 'OVERDUE';
  page?: number;
  limit?: number;
} = {}) {
  const query = toQuery({
    status: options.status,
    page: options.page,
    limit: options.limit,
  });
  return useSWR<Paginated<LoanerLoan>>(`/api/loaner-loans${query}`, (url: string) =>
    api.get<Paginated<LoanerLoan>>(url),
  );
}

/** POST /api/loaner-loans (loaner:manage) */
export function createLoanerLoan(input: LoanerLoanInput): Promise<LoanerLoan> {
  return api.post<LoanerLoan>('/api/loaner-loans', input);
}

/** POST /api/loaner-loans/[id]/return (loaner:manage) */
export function returnLoanerLoan(
  id: number | string,
  input: LoanerReturnInput,
): Promise<LoanerLoan> {
  return api.post<LoanerLoan>(`/api/loaner-loans/${id}/return`, input);
}
