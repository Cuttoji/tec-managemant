import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AdjustForm } from '@/components/stock/adjust-form';
import { ReceiveForm } from '@/components/stock/receive-form';
import { TransferForm } from '@/components/stock/transfer-form';
import { useParts, useStockLocations } from '@/hooks/useStock';

vi.mock('@/hooks/useStock', () => ({
  useParts: vi.fn(),
  useStockLocations: vi.fn(),
}));

const mockedUseParts = vi.mocked(useParts);
const mockedUseLocations = vi.mocked(useStockLocations);

function mockOptions() {
  mockedUseParts.mockReturnValue({
    data: [
      { id: 1, code: 'P-001', name: 'ลูกกลิ้ง', kind: 'PART', unit: 'ชิ้น', minQty: null, isActive: true },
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

describe('ReceiveForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockOptions();
  });

  it('แสดง validation เมื่อไม่เลือกวัสดุ/ที่เก็บและไม่กรอกจำนวน', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ReceiveForm onSubmit={onSubmit} />);

    await user.click(screen.getByTestId('stock-receive-submit'));

    expect(await screen.findByText('กรุณาเลือกวัสดุ/อะไหล่')).toBeInTheDocument();
    expect(screen.getByText('กรุณาเลือกที่เก็บ')).toBeInTheDocument();
    expect(screen.getByText('กรุณากรอกจำนวน')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('เรียก onSubmit ด้วยค่าตัวเลขที่ถูกต้อง', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<ReceiveForm onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText('วัสดุ/อะไหล่ *'), '1');
    await user.selectOptions(screen.getByLabelText('รับเข้าที่เก็บ *'), '1');
    await user.type(screen.getByLabelText('จำนวน *'), '5');
    await user.click(screen.getByTestId('stock-receive-submit'));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        { partId: 1, locationId: 1, qty: 5, unitCost: undefined, reason: undefined },
        expect.anything(),
      ),
    );
  });
});

describe('TransferForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockOptions();
  });

  it('แจ้ง error เมื่อต้นทางและปลายทางเป็นที่เดียวกัน', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<TransferForm onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText('วัสดุ/อะไหล่ *'), '1');
    await user.selectOptions(screen.getByLabelText('จากที่เก็บ *'), '1');
    await user.selectOptions(screen.getByLabelText('ไปที่เก็บ *'), '1');
    await user.type(screen.getByLabelText('จำนวน *'), '3');
    await user.click(screen.getByTestId('stock-transfer-submit'));

    expect(
      await screen.findByText('ที่เก็บต้นทางและปลายทางต้องไม่ใช่ที่เดียวกัน'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('เรียก onSubmit เมื่อโอนระหว่างสองที่เก็บที่ต่างกัน', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<TransferForm onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText('วัสดุ/อะไหล่ *'), '1');
    await user.selectOptions(screen.getByLabelText('จากที่เก็บ *'), '1');
    await user.selectOptions(screen.getByLabelText('ไปที่เก็บ *'), '2');
    await user.type(screen.getByLabelText('จำนวน *'), '3');
    await user.click(screen.getByTestId('stock-transfer-submit'));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        { partId: 1, fromLocationId: 1, toLocationId: 2, qty: 3, reason: undefined },
        expect.anything(),
      ),
    );
  });
});

describe('AdjustForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockOptions();
  });

  it('แจ้ง error เมื่อ delta = 0 และไม่กรอกเหตุผล', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<AdjustForm onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText('วัสดุ/อะไหล่ *'), '1');
    await user.selectOptions(screen.getByLabelText('ที่เก็บ *'), '1');
    await user.type(screen.getByLabelText('จำนวนที่ปรับ (+ เพิ่ม / − ลด) *'), '0');
    await user.click(screen.getByTestId('stock-adjust-submit'));

    expect(await screen.findByText('จำนวนต้องเป็นจำนวนเต็มและไม่ใช่ 0')).toBeInTheDocument();
    expect(screen.getByText('กรุณาระบุเหตุผลการปรับยอด')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('เรียก onSubmit ด้วยค่า delta และเหตุผล', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<AdjustForm onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText('วัสดุ/อะไหล่ *'), '1');
    await user.selectOptions(screen.getByLabelText('ที่เก็บ *'), '1');
    await user.type(screen.getByLabelText('จำนวนที่ปรับ (+ เพิ่ม / − ลด) *'), '5');
    await user.type(screen.getByLabelText('เหตุผลการปรับยอด *'), 'นับสต็อกประจำเดือน');
    await user.click(screen.getByTestId('stock-adjust-submit'));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        { partId: 1, locationId: 1, delta: 5, reason: 'นับสต็อกประจำเดือน' },
        expect.anything(),
      ),
    );
  });
});
