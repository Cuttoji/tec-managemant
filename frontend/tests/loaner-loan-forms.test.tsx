import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { LoanerLoanForm } from '@/components/loaner/loaner-loan-form';
import { LoanerReturnForm } from '@/components/loaner/loaner-return-form';
import { LoanerLoanTable } from '@/components/loaner/loaner-loan-table';
import { useAssets } from '@/hooks/useAssets';
import { useUsers } from '@/hooks/useUsers';
import { useLoanerLoans } from '@/hooks/useLoanerLoans';
import type { Asset, User } from '@/lib/types';

vi.mock('@/hooks/useAssets', () => ({ useAssets: vi.fn() }));
vi.mock('@/hooks/useUsers', () => ({ useUsers: vi.fn() }));
vi.mock('@/hooks/useLoanerLoans', () => ({ useLoanerLoans: vi.fn() }));

const mockedUseLoans = vi.mocked(useLoanerLoans);

describe('LoanerLoanForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAssets).mockReturnValue({
      data: { items: [], total: 0, page: 1, limit: 25 },
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    } as unknown as ReturnType<typeof useAssets>);
    vi.mocked(useUsers).mockReturnValue([] as any);
  });

  it('แสดง validation เมื่อไม่เลือกครุภัณฑ์และช่าง', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <LoanerLoanForm onSubmit={onSubmit} technicians={[]} assets={[]} />
    );

    await user.click(screen.getByRole('button', { name: /สร้างรายการยืม/ }));

    expect(await screen.findByText('กรุณาเลือกครุภัณฑ์ที่ให้ยืม')).toBeInTheDocument();
    expect(screen.getByText('กรุณาเลือกช่างที่ยืม')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('เรียก onSubmit ด้วยค่าที่ถูกต้อง', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <LoanerLoanForm
        onSubmit={onSubmit}
        technicians={[
          { id: 2, name: 'สมชาย', email: 't@x.com', role: 'TECHNICIAN', permissions: [], isActive: true },
        ] as unknown as User[]}
        assets={[
          { id: 1, assetTag: 'A-001', serialNumber: 'S1', model: 'Printer X', type: 'PRINTER', isActive: true },
        ] as unknown as Asset[]}
      />
    );

    await user.selectOptions(screen.getByLabelText('ครุภัณฑ์ที่ให้ยืม *'), '1');
    await user.selectOptions(screen.getByLabelText('ช่างผู้ยืม *'), '2');
    await user.type(screen.getByLabelText('วันที่ครบกำหนดคืน'), '2026-12-31');
    await user.click(screen.getByRole('button', { name: /สร้างรายการยืม/ }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        assetId: 1,
        technicianId: 2,
        dueDate: '2026-12-31',
        notes: undefined,
      }),
    );
  });
});

describe('LoanerReturnForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('เรียก onSubmit พร้อมหมายเหตุ', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<LoanerReturnForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('หมายเหตุการคืน'), 'คืนเรียบร้อยแล้ว');
    await user.click(screen.getByRole('button', { name: /คืนเครื่องยืม/ }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ notes: 'คืนเรียบร้อยแล้ว' }),
    );
  });
});

describe('LoanerLoanTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('แสดง empty state เมื่อไม่มีรายการยืม', async () => {
    mockedUseLoans.mockReturnValue({
      data: { items: [], total: 0, page: 1, limit: 20 },
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    } as unknown as ReturnType<typeof useLoanerLoans>);

    render(<LoanerLoanTable onReturn={vi.fn()} />);

    expect(await screen.findByText('ยังไม่มีรายการยืมเครื่องยืม')).toBeInTheDocument();
  });

  it('แสดงรายการยืมและปุ่มคืนเมื่อสถานะยืมอยู่', async () => {
    const loans: Asset[] = [] as unknown as Asset[];
    mockedUseLoans.mockReturnValue({
      data: {
        items: [
          {
            id: 5,
            asset: { id: 1, assetTag: 'A-001', serialNumber: 'S1', model: 'Printer X', type: 'PRINTER' },
            technician: { id: 2, name: 'สมชาย', email: 't@x.com' },
            loanedAt: '2026-12-19T10:00:00Z',
            dueDate: '2026-12-31',
            returnedAt: null,
            status: 'LOANED',
            notes: null,
            createdBy: 1,
            createdByUser: { id: 1, name: 'แอดมิน', email: 'a@x.com' },
            createdAt: '2026-12-19T10:00:00Z',
            updatedAt: '2026-12-19T10:00:00Z',
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
      },
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    } as unknown as ReturnType<typeof useLoanerLoans>);

    const onReturn = vi.fn();
    render(<LoanerLoanTable onReturn={onReturn} />);

    expect(await screen.findByText('ยืมอยู่')).toBeInTheDocument();
    expect(screen.getByText('สมชาย')).toBeInTheDocument();
    expect(screen.getByTestId('loaner-return-button-5')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByTestId('loaner-return-button-5'));
    expect(onReturn).toHaveBeenCalledWith(5);
  });
});
