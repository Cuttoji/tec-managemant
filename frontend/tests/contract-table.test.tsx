import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ContractTable } from '@/components/contracts/contract-table';
import type { Contract } from '@/lib/types';

function makeContract(overrides: Partial<Contract> = {}): Contract {
  return {
    id: 1,
    customerId: 10,
    customer: { id: 10, name: 'บริษัท แอนด์ ซัน จำกัด', isActive: true },
    name: 'สัญญาซ่อมบำรุงประจำปี 2569',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    description: 'สัญญาดูแลครุภัณฑ์สำนักงานทั้งปี',
    contractedQty: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    _count: { assets: 4 },
    ...overrides,
  };
}

const handlers = {
  onRates: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
};

function renderTable(
  props: Partial<React.ComponentProps<typeof ContractTable>> = {},
) {
  return render(
    <ContractTable contracts={[makeContract()]} canManage={false} canDelete={false} {...handlers} {...props} />,
  );
}

describe('ContractTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('แสดงหัวคอลัมน์ครบถ้วนตามสัญญา', () => {
    renderTable();

    for (const header of [
      'ลูกค้า',
      'ชื่อสัญญา',
      'วันที่เริ่มต้น',
      'วันที่สิ้นสุด',
      'จำนวนครุภัณฑ์',
      'จำนวนเครื่องตามสัญญา',
    ]) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }
  });

  it('แสดงหนึ่งแถวต่อหนึ่งสัญญาจาก props พร้อมชื่อสัญญา', () => {
    renderTable({
      contracts: [
        makeContract({ id: 1, name: 'สัญญาปี 2569' }),
        makeContract({ id: 2, name: 'สัญญาปี 2570' }),
      ],
    });

    expect(screen.getAllByTestId('contract-row')).toHaveLength(2);
    expect(screen.getByText('สัญญาปี 2569')).toBeInTheDocument();
    expect(screen.getByText('สัญญาปี 2570')).toBeInTheDocument();
  });

  it('แสดงชื่อลูกค้าจาก relation customer', () => {
    renderTable({
      contracts: [makeContract({ customer: { id: 10, name: 'ลูกค้ารายใหญ่', isActive: true } })],
    });

    expect(screen.getByText('ลูกค้ารายใหญ่')).toBeInTheDocument();
  });

  it('แสดง "—" แทนวันที่สิ้นสุดเมื่อ endDate เป็น null', () => {
    renderTable({ contracts: [makeContract({ endDate: null, contractedQty: 5 })] });

    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('แสดงจำนวนครุภัณฑ์จาก _count.assets', () => {
    renderTable({ contracts: [makeContract({ _count: { assets: 9 } })] });

    expect(screen.getByText('9')).toBeInTheDocument();
  });

  it('แสดง contractedQty และ "—" เมื่อไม่มีจำนวนเครื่องตามสัญญา', () => {
    renderTable({ contracts: [makeContract({ contractedQty: 12 })] });
    expect(screen.getByText('12')).toBeInTheDocument();

    renderTable({ contracts: [makeContract({ contractedQty: null })] });
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('ไม่แสดงแถวใดเลยเมื่อ contracts ว่าง แต่ยังคงหัวตาราง', () => {
    renderTable({ contracts: [] });

    expect(screen.queryAllByTestId('contract-row')).toHaveLength(0);
    expect(screen.getByText('ชื่อสัญญา')).toBeInTheDocument();
    expect(screen.getByTestId('contract-table')).toBeInTheDocument();
  });

  it('ซ่อนปุ่มแก้ไข/ลบ เมื่อไม่มีสิทธิ์ (canManage/canDelete = false)', () => {
    renderTable({ canManage: false, canDelete: false });

    expect(screen.queryByTestId('contract-edit-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('contract-delete-button')).not.toBeInTheDocument();
  });

  it('แสดงปุ่มแก้ไขเมื่อ canManage และเรียก onEdit ด้วยสัญญานั้น', async () => {
    const user = userEvent.setup();
    const contract = makeContract({ id: 42, name: 'สัญญารายใหญ่' });
    renderTable({ contracts: [contract], canManage: true });

    await user.click(screen.getByTestId('contract-edit-button'));

    expect(handlers.onEdit).toHaveBeenCalledWith(contract);
    expect(screen.queryByTestId('contract-delete-button')).not.toBeInTheDocument();
  });

  it('แสดงปุ่มลบเมื่อ canDelete และเรียก onDelete ด้วยสัญญานั้น', async () => {
    const user = userEvent.setup();
    const contract = makeContract({ id: 9 });
    renderTable({ contracts: [contract], canDelete: true });

    await user.click(screen.getByTestId('contract-delete-button'));

    expect(handlers.onDelete).toHaveBeenCalledWith(contract);
    expect(screen.queryByTestId('contract-edit-button')).not.toBeInTheDocument();
  });

  it('แสดงปุ่มราคาทุกแถวเสมอ และเรียก onRates ด้วยสัญญานั้น', async () => {
    const user = userEvent.setup();
    const contract = makeContract({ id: 77, name: 'สัญญาที่มีราคา' });
    renderTable({ contracts: [contract], canManage: false, canDelete: false });

    const ratesButton = screen.getByTestId('contract-rates-button');
    await user.click(ratesButton);

    expect(handlers.onRates).toHaveBeenCalledWith(contract);
  });
});
