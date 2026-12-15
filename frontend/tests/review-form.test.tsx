import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ReviewForm } from '@/components/maintenance/review-form';

describe('ReviewForm', () => {
  it('โหมดอนุมัติ: แสดงปุ่มและ placeholder สำหรับอนุมัติ', () => {
    render(<ReviewForm approved onSubmit={vi.fn()} />);

    expect(screen.getByTestId('maintenance-review-form')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'ยืนยันอนุมัติ' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('บันทึกการตรวจสอบ')).toHaveAttribute(
      'placeholder',
      'รายละเอียดการอนุมัติ (ไม่บังคับ)',
    );
  });

  it('โหมดตีกลับ: แสดงปุ่มและ placeholder สำหรับตีกลับ', () => {
    render(<ReviewForm approved={false} onSubmit={vi.fn()} />);

    expect(
      screen.getByRole('button', { name: 'ยืนยันตีกลับ' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('บันทึกการตรวจสอบ')).toHaveAttribute(
      'placeholder',
      'เหตุผลที่ตีกลับ',
    );
  });

  it('ส่งค่าที่กรอกพร้อม approved กลับผ่าน onSubmit', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<ReviewForm approved onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('บันทึกการตรวจสอบ'), 'เห็นชอบ');
    await user.click(screen.getByRole('button', { name: 'ยืนยันอนุมัติ' }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        approved: true,
        reviewNotes: 'เห็นชอบ',
      }),
    );
  });

  it('แสดงปุ่มยกเลิกและเรียก onCancel เมื่อกด', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(<ReviewForm approved={false} onSubmit={vi.fn()} onCancel={onCancel} />);

    await user.click(screen.getByRole('button', { name: 'ยกเลิก' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('ไม่แสดงปุ่มยกเลิกเมื่อไม่ส่ง onCancel', () => {
    render(<ReviewForm approved onSubmit={vi.fn()} />);

    expect(
      screen.queryByRole('button', { name: 'ยกเลิก' }),
    ).not.toBeInTheDocument();
  });
});
