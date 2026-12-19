import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CustomerForm } from '@/components/customers/customer-form';

describe('CustomerForm', () => {
  it('แสดงข้อความ validation เมื่อส่งฟอร์มโดยไม่กรอกชื่อลูกค้า', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<CustomerForm onSubmit={onSubmit} />);

    await user.click(screen.getByTestId('customer-form-submit'));

    expect(await screen.findByText('กรุณากรอกชื่อลูกค้า')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('เรียก onSubmit ด้วยค่าที่กรอกในฟอร์ม', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<CustomerForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('ชื่อลูกค้า *'), 'บริษัท แอนด์ ซัน จำกัด');
    await user.click(screen.getByTestId('customer-form-submit'));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        {
          name: 'บริษัท แอนด์ ซัน จำกัด',
          contactName: undefined,
          phone: undefined,
          email: undefined,
          isActive: true,
          notes: undefined,
        },
        expect.anything(),
      ),
    );
  });

  it('แสดงค่าตั้งต้นในโหมดแก้ไข', () => {
    render(
      <CustomerForm
        defaultValues={{ name: 'ลูกค้าตัวอย่าง', contactName: 'สมชาย ใจดี' }}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('ชื่อลูกค้า *')).toHaveValue('ลูกค้าตัวอย่าง');
    expect(screen.getByLabelText('ชื่อผู้ติดต่อ')).toHaveValue('สมชาย ใจดี');
  });

  it('เรียก onCancel เมื่อกดยกเลิก และซ่อนปุ่มยกเลิกเมื่อไม่ส่ง onCancel', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const { rerender } = render(
      <CustomerForm onSubmit={vi.fn()} onCancel={onCancel} />,
    );

    await user.click(screen.getByRole('button', { name: 'ยกเลิก' }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    rerender(<CustomerForm onSubmit={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'ยกเลิก' })).not.toBeInTheDocument();
  });
});
