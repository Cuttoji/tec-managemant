import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ClaimForm } from '@/components/claims/claim-form';
import { useParts } from '@/hooks/useStock';

vi.mock('@/hooks/useStock', () => ({
  useParts: vi.fn(),
}));

const mockedUseParts = vi.mocked(useParts);

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

describe('ClaimForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseParts.mockReturnValue({
      data: [
        { id: 5, code: 'P-001', name: 'ลูกกลิ้ง', kind: 'PART', unit: 'ชิ้น', minQty: null, isActive: true },
      ],
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    } as unknown as ReturnType<typeof useParts>);
  });

  it('แสดง validation เมื่อไม่กรอกข้อมูลจำเป็น', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ClaimForm onSubmit={onSubmit} />);

    await user.click(screen.getByTestId('claim-form-submit'));

    expect(await screen.findByText('กรุณากรอกเลขที่เคลม')).toBeInTheDocument();
    expect(screen.getByText('กรุณากรอกชื่อผู้ขาย/ผู้จัดจำหน่าย')).toBeInTheDocument();
    expect(screen.getByText('กรุณาเลือกอะไหล่')).toBeInTheDocument();
    expect(screen.getByText('กรุณากรอกจำนวน')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('เรียก onSubmit ด้วยค่าที่กรอกและวันที่เริ่มต้นเป็นวันนี้', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<ClaimForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('เลขที่เคลม *'), 'CLM-001');
    await user.type(screen.getByLabelText('ผู้ขาย/ผู้จัดจำหน่าย *'), 'บริษัท ก');
    await user.selectOptions(screen.getByLabelText('อะไหล่ *'), '5');
    await user.type(screen.getByLabelText('จำนวน *'), '2');
    await user.click(screen.getByTestId('claim-form-submit'));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        {
          claimNo: 'CLM-001',
          supplierName: 'บริษัท ก',
          partId: 5,
          qty: 2,
          sentAt: todayIso(),
          note: undefined,
        },
        expect.anything(),
      ),
    );
  });
});
