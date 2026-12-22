import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { StockUseForm } from '@/components/maintenance/stock-use-form';
import { StockReturnForm } from '@/components/maintenance/stock-return-form';
import { StockMovementsPanel } from '@/components/maintenance/stock-movements-panel';
import { useParts, useStockLocations, useStockMovements } from '@/hooks/useStock';

vi.mock('@/hooks/useStock', () => ({
  useParts: vi.fn(),
  useStockLocations: vi.fn(),
  useStockMovements: vi.fn(),
}));

const mockedUseParts = vi.mocked(useParts);
const mockedUseLocations = vi.mocked(useStockLocations);
const mockedUseMovements = vi.mocked(useStockMovements);

function mockStockOptions() {
  mockedUseParts.mockReturnValue({
    data: [
      { id: 1, code: 'P-001', name: 'ลูกกลิ้ง', kind: 'PART', unit: 'ชิ้น', minQty: null, isActive: true },
      { id: 2, code: 'C-001', name: 'ตลับหมึก', kind: 'CONSUMABLE', unit: 'ชิ้น', minQty: 5, isActive: true },
    ],
    error: undefined,
    isLoading: false,
    isValidating: false,
    mutate: vi.fn(),
  } as unknown as ReturnType<typeof useParts>);
  mockedUseLocations.mockReturnValue({
    data: [
      { id: 1, name: 'คลังกลาง', type: 'CENTRAL', userId: null, isActive: true },
      { id: 2, name: 'รถช่างสมชาย', type: 'TECHNICIAN', userId: 2, isActive: true },
    ],
    error: undefined,
    isLoading: false,
    isValidating: false,
    mutate: vi.fn(),
  } as unknown as ReturnType<typeof useStockLocations>);
}

describe('StockUseForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStockOptions();
  });

  it('แสดง validation เมื่อไม่เลือกวัสดุ/ที่เก็บและไม่กรอกจำนวน', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<StockUseForm onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: /เบิกจากคลัง/ }));

    expect(await screen.findByText('กรุณาเลือกวัสดุ/อะไหล่')).toBeInTheDocument();
    expect(screen.getByText('กรุณาเลือกที่เก็บ')).toBeInTheDocument();
    expect(screen.getByText('กรุณากรอกจำนวน')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('เรียก onSubmit ด้วยค่าที่ถูกต้องเมื่อเลือกครบ', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<StockUseForm onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText('วัสดุ/อะไหล่ *'), '1');
    await user.selectOptions(screen.getByLabelText('ที่เก็บ *'), '1');
    await user.type(screen.getByLabelText('จำนวน *'), '3');
    await user.type(screen.getByLabelText('เหตุผล'), 'เปลี่ยนลูกกลิ้งเครื่องพิมพ์');
    await user.click(screen.getByRole('button', { name: /เบิกจากคลัง/ }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        partId: 1,
        locationId: 1,
        qty: 3,
        reason: 'เปลี่ยนลูกกลิ้งเครื่องพิมพ์',
      }),
    );
  });
});

describe('StockReturnForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStockOptions();
  });

  it('แสดง validation เมื่อไม่เลือกวัสดุ/ที่เก็บและไม่กรอกจำนวน', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<StockReturnForm onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: /คืนเข้าคลัง/ }));

    expect(await screen.findByText('กรุณาเลือกวัสดุ/อะไหล่')).toBeInTheDocument();
    expect(screen.getByText('กรุณาเลือกที่เก็บ')).toBeInTheDocument();
    expect(screen.getByText('กรุณากรอกจำนวน')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('เรียก onSubmit ด้วยค่าที่ถูกต้องสำหรับวัสดุประเภท PART', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<StockReturnForm onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText('วัสดุ/อะไหล่ *'), '1');
    await user.selectOptions(screen.getByLabelText('ที่เก็บ *'), '2');
    await user.type(screen.getByLabelText('จำนวน *'), '2');
    await user.click(screen.getByRole('button', { name: /คืนเข้าคลัง/ }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        partId: 1,
        locationId: 2,
        qty: 2,
        unitCost: undefined,
        reason: undefined,
      }),
    );
  });

  it('เรียก onSubmit พร้อม unitCost สำหรับวัสดุประเภท CONSUMABLE', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<StockReturnForm onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText('วัสดุ/อะไหล่ *'), '2');
    await user.selectOptions(screen.getByLabelText('ที่เก็บ *'), '1');
    await user.type(screen.getByLabelText('จำนวน *'), '1');
    await user.type(screen.getByLabelText('ต้นทุนต่อหน่วย (บาท)'), '125.50');
    await user.click(screen.getByRole('button', { name: /คืนเข้าคลัง/ }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        partId: 2,
        locationId: 1,
        qty: 1,
        unitCost: 125.5,
        reason: undefined,
      }),
    );
  });
});

describe('StockMovementsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStockOptions();
  });

  it('แสดง empty state เมื่อไม่มีรายการเคลื่อนไหว', async () => {
    mockedUseMovements.mockReturnValue({
      data: { items: [], total: 0, page: 1, limit: 20 },
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    } as unknown as ReturnType<typeof useStockMovements>);

    render(<StockMovementsPanel maintenanceId={5} />);

    expect(await screen.findByText('ยังไม่มีการเคลื่อนไหวสต็อก')).toBeInTheDocument();
  });

  it('แสดงรายการเคลื่อนไหวเมื่อมีข้อมูล', async () => {
    mockedUseMovements.mockReturnValue({
      data: {
        items: [
          {
            id: 10,
            type: 'JOB_USE',
            partId: 1,
            locationId: 1,
            qty: -3,
            balanceAfter: 7,
            unitCost: null,
            lotId: null,
            maintenanceId: 5,
            transferGroupId: null,
            reason: 'ใช้ซ่อมเครื่องพิมพ์',
            createdBy: 2,
            createdAt: '2026-12-19T10:00:00Z',
            part: { id: 1, code: 'P-001', name: 'ลูกกลิ้ง', kind: 'PART', unit: 'ชิ้น' },
            location: { id: 1, name: 'คลังกลาง', type: 'CENTRAL' },
            createdByUser: { id: 2, name: 'สมชาย ใจดี', email: 's@x.com' },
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
    } as unknown as ReturnType<typeof useStockMovements>);

    render(<StockMovementsPanel maintenanceId={5} />);

    expect(await screen.findByText('เบิกใช้ในงาน')).toBeInTheDocument();
    expect(screen.getByText('P-001 — ลูกกลิ้ง')).toBeInTheDocument();
    expect(screen.getByText('-3')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
  });
});
