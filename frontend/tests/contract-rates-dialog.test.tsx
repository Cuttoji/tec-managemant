import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ContractRatesDialog } from '@/components/contracts/contract-rates-dialog';
import {
  createContractRate,
  deleteContractRate,
  useContractRates,
} from '@/hooks/useCustomers';
import { useSession } from '@/hooks/useSession';
import type { Contract, ContractRate, SessionUser } from '@/lib/types';

vi.mock('@/hooks/useCustomers', () => ({
  useContractRates: vi.fn(),
  createContractRate: vi.fn(),
  updateContractRate: vi.fn(),
  deleteContractRate: vi.fn(),
}));

vi.mock('@/hooks/useSession');

const mockedUseContractRates = vi.mocked(useContractRates);
const mockedCreate = vi.mocked(createContractRate);
const mockedDelete = vi.mocked(deleteContractRate);
const mockedUseSession = vi.mocked(useSession);

const admin: SessionUser = {
  id: 'u1',
  name: 'ผู้ดูแลระบบ',
  email: 'admin@example.com',
  role: 'ADMIN',
  permissions: [],
};

const contract: Contract = {
  id: 5,
  customerId: 1,
  name: 'สัญญาทดสอบราคา',
  startDate: '2026-01-01',
  endDate: null,
  description: null,
  contractedQty: 10,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const rates: ContractRate[] = [
  {
    id: 11,
    contractId: 5,
    pricePerPageBw: '0.5',
    pricePerPageColor: '1.25',
    effectiveFrom: '2026-01-01T00:00:00Z',
    effectiveTo: null,
  },
  {
    id: 12,
    contractId: 5,
    pricePerPageBw: '0.75',
    pricePerPageColor: '2',
    effectiveFrom: '2026-07-01T00:00:00Z',
    effectiveTo: '2026-12-31T00:00:00Z',
  },
];

function mockSession(user: SessionUser) {
  mockedUseSession.mockReturnValue({
    session: { user },
    user,
    isLoading: false,
    error: undefined,
    mutate: vi.fn(),
  } as unknown as ReturnType<typeof useSession>);
}

function renderDialog(
  props: Partial<React.ComponentProps<typeof ContractRatesDialog>> = {},
) {
  return render(
    <ContractRatesDialog contract={contract} open onOpenChange={vi.fn()} {...props} />,
  );
}

describe('ContractRatesDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSession(admin);
    mockedUseContractRates.mockReturnValue({
      data: rates,
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    } as unknown as ReturnType<typeof useContractRates>);
  });

  it('เรนเดอร์ไดอะล็อกและแสดงประวัติราคาด้วย .slice(0, 10)', () => {
    renderDialog();

    expect(screen.getByTestId('contract-rates-dialog')).toBeInTheDocument();
    expect(screen.getByTestId('contract-rate-form')).toBeInTheDocument();

    const rows = screen.getAllByTestId('contract-rate-row');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('2026-01-01');
    expect(rows[0]).toHaveTextContent('—');
    expect(rows[1]).toHaveTextContent('2026-07-01');
    expect(rows[1]).toHaveTextContent('2026-12-31');
  });

  it('แสดง error เมื่อกรอกราคาติดลบและไม่เรียก createContractRate', async () => {
    const user = userEvent.setup();
    renderDialog();

    fireEvent.change(screen.getByLabelText('ราคาขาวดำ (บาท/แผ่น) *'), {
      target: { value: '-1' },
    });
    await user.type(screen.getByLabelText('ราคาสี (บาท/แผ่น) *'), '1');
    fireEvent.change(screen.getByLabelText('เริ่มมีผล *'), {
      target: { value: '2026-01-01' },
    });
    await user.click(screen.getByTestId('contract-rate-form-submit'));

    expect(
      await screen.findByText('กรุณากรอกราคาขาวดำตั้งแต่ 0 และไม่เกินทศนิยม 4 ตำแหน่ง'),
    ).toBeInTheDocument();
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('แสดง error เมื่อวันที่สิ้นสุดก่อนวันที่เริ่มมีผล และไม่เรียก createContractRate', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.type(screen.getByLabelText('ราคาขาวดำ (บาท/แผ่น) *'), '1');
    await user.type(screen.getByLabelText('ราคาสี (บาท/แผ่น) *'), '2');
    fireEvent.change(screen.getByLabelText('เริ่มมีผล *'), {
      target: { value: '2026-02-01' },
    });
    fireEvent.change(screen.getByLabelText('สิ้นสุด'), {
      target: { value: '2026-01-01' },
    });
    await user.click(screen.getByTestId('contract-rate-form-submit'));

    expect(
      await screen.findByText('วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่มมีผล'),
    ).toBeInTheDocument();
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('submit ฟอร์มที่ถูกต้องและเรียก createContractRate ด้วยค่าที่ coerce แล้ว', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.type(screen.getByLabelText('ราคาขาวดำ (บาท/แผ่น) *'), '1');
    await user.type(screen.getByLabelText('ราคาสี (บาท/แผ่น) *'), '2');
    fireEvent.change(screen.getByLabelText('เริ่มมีผล *'), {
      target: { value: '2026-01-01' },
    });
    await user.click(screen.getByTestId('contract-rate-form-submit'));

    await waitFor(() =>
      expect(mockedCreate).toHaveBeenCalledWith(5, {
        pricePerPageBw: 1,
        pricePerPageColor: 2,
        effectiveFrom: '2026-01-01',
        effectiveTo: undefined,
      }),
    );
  });

  it('กดปุ่มลบแล้วเรียก deleteContractRate ด้วย contractId และ rateId', async () => {
    const user = userEvent.setup();
    renderDialog();

    const deleteButtons = screen.getAllByTestId('contract-rate-delete-button');
    await user.click(deleteButtons[0]);

    await waitFor(() => expect(mockedDelete).toHaveBeenCalledWith(5, 11));
  });

  it('ซ่อนปุ่มเพิ่ม/แก้/ลบ เมื่อไม่มีสิทธิ์ customer:manage แต่ยังเห็นประวัติราคา', () => {
    const technician: SessionUser = {
      id: 'u2',
      name: 'ช่างสมชาย',
      email: 'tech@example.com',
      role: 'TECHNICIAN',
      permissions: [],
    };
    mockSession(technician);
    renderDialog();

    expect(screen.queryByTestId('contract-rate-form')).not.toBeInTheDocument();
    expect(screen.queryByTestId('contract-rate-delete-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('contract-rate-edit-button')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('contract-rate-row')).toHaveLength(2);
  });
});
