import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TokenForm } from '@/components/tokens/token-form';

describe('TokenForm', () => {
  it('แสดงข้อความ validation เมื่อส่งฟอร์มโดยไม่กรอกชื่อ', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<TokenForm onSubmit={onSubmit} />);

    await user.click(screen.getByTestId('token-form-submit'));

    expect(await screen.findByText('กรุณากรอกชื่อ token')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('เรียก onSubmit ด้วยชื่อ token และไม่มีวันหมดอายุ (เว้นว่าง)', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<TokenForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('ชื่อ token *'), 'ระบบ ERP');
    await user.click(screen.getByTestId('token-form-submit'));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        { name: 'ระบบ ERP', expiresInDays: undefined },
        expect.anything(),
      ),
    );
  });

  it('แปลงค่าอายุ token ที่กรอกเป็นตัวเลข', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<TokenForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('ชื่อ token *'), 'ระบบสต็อก');
    await user.type(screen.getByLabelText('อายุการใช้งาน (วัน)'), '30');
    await user.click(screen.getByTestId('token-form-submit'));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        { name: 'ระบบสต็อก', expiresInDays: 30 },
        expect.anything(),
      ),
    );
  });

  it('แสดงข้อความ validation เมื่ออายุ token เกิน 3650 วัน', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<TokenForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('ชื่อ token *'), 'ระบบ ERP');
    await user.type(screen.getByLabelText('อายุการใช้งาน (วัน)'), '4000');
    await user.click(screen.getByTestId('token-form-submit'));

    expect(await screen.findByText('ต้องไม่เกิน 3650 วัน')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('เรียก onCancel เมื่อกดยกเลิก และซ่อนปุ่มยกเลิกเมื่อไม่ส่ง onCancel', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const { rerender } = render(
      <TokenForm onSubmit={vi.fn()} onCancel={onCancel} />,
    );

    await user.click(screen.getByRole('button', { name: 'ยกเลิก' }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    rerender(<TokenForm onSubmit={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'ยกเลิก' })).not.toBeInTheDocument();
  });
});
