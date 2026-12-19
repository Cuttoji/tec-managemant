import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ContractForm } from '@/components/contracts/contract-form';
import { useCustomers } from '@/hooks/useCustomers';

vi.mock('@/hooks/useCustomers', () => ({
  useCustomers: vi.fn(),
}));

const mockedUseCustomers = vi.mocked(useCustomers);

function makeCustomers() {
  return [
    { id: 1, name: 'บริษัท แอนด์ ซัน จำกัด', contactName: null, phone: null, email: null, isActive: true, notes: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', _count: { assets: 0, contracts: 0, locations: 0 } },
    { id: 2, name: 'ห้างค้าปลีก เอ็นจิเนียริ่ง', contactName: null, phone: null, email: null, isActive: true, notes: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', _count: { assets: 0, contracts: 0, locations: 0 } },
  ];
}

describe('ContractForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseCustomers.mockReturnValue({
      data: makeCustomers(),
      error: undefined,
      mutate: () => {},
      isValidating: false,
      isLoading: false,
    } as unknown as ReturnType<typeof useCustomers>);
  });

  it('แสดงข้อความ validation เมื่อส่งฟอร์มโดยไม่เลือกลูกค้าและไม่กรอกชื่อสัญญา', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ContractForm onSubmit={onSubmit} />);

    await user.click(screen.getByTestId('contract-form-submit'));

    // ข้อความ validation แสดงใน <p role="alert"> (ไม่รวม <option> placeholder)
    const errorMessages = screen.getAllByRole('alert');
    expect(errorMessages.map((el) => el.textContent)).toContain('กรุณาเลือกลูกค้า');
    expect(errorMessages.map((el) => el.textContent)).toContain('กรุณากรอกชื่อสัญญา');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('เรียก onSubmit ด้วยค่าที่กรอกในฟอร์ม', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<ContractForm onSubmit={onSubmit} />);

    await user.selectOptions(screen.getByLabelText('ลูกค้า *'), '1');
    await user.type(screen.getByLabelText('ชื่อสัญญา *'), 'สัญญาซ่อมบำรุงประจำปี 2569');
    await user.type(screen.getByLabelText('วันที่เริ่มต้น *'), '2026-01-01');
    await user.click(screen.getByTestId('contract-form-submit'));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        {
          customerId: 1,
          name: 'สัญญาซ่อมบำรุงประจำปี 2569',
          startDate: '2026-01-01',
          endDate: undefined,
          description: undefined,
          contractedQty: undefined,
        },
        expect.anything(),
      ),
    );
  });

  it('แสดงค่าตั้งต้นในโหมดแก้ไข', () => {
    render(
      <ContractForm
        defaultValues={{
          customerId: '1',
          name: 'สัญญาตัวอย่าง',
          startDate: '2026-01-01',
          endDate: '2026-12-31',
          description: 'คำอธิบายตัวอย่าง',
          contractedQty: 8,
        }}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('ชื่อสัญญา *')).toHaveValue('สัญญาตัวอย่าง');
    expect(screen.getByLabelText('วันที่เริ่มต้น *')).toHaveValue('2026-01-01');
    expect(screen.getByLabelText('วันที่สิ้นสุด')).toHaveValue('2026-12-31');
    expect(screen.getByLabelText('จำนวนเครื่องตามสัญญา')).toHaveValue(8);
  });

  it('เรียก onCancel เมื่อกดยกเลิก และซ่อนปุ่มยกเลิกเมื่อไม่ส่ง onCancel', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const { rerender } = render(
      <ContractForm onSubmit={vi.fn()} onCancel={onCancel} />,
    );

    await user.click(screen.getByRole('button', { name: 'ยกเลิก' }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    rerender(<ContractForm onSubmit={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'ยกเลิก' })).not.toBeInTheDocument();
  });
});
