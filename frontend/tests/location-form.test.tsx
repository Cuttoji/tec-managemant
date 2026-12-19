import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { LocationForm } from '@/components/locations/location-form';

describe('LocationForm', () => {
  it('แสดงข้อความ validation เมื่อส่งฟอร์มโดยไม่กรอกชื่อ', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<LocationForm onSubmit={onSubmit} />);

    await user.click(screen.getByTestId('location-form-submit'));

    expect(await screen.findByText('กรุณากรอกชื่อสถานที่')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('เรียก onSubmit ด้วยชื่อสถานที่ที่กรอก', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<LocationForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('ชื่อสถานที่ *'), 'ห้องปฏิบัติการ A');
    await user.click(screen.getByTestId('location-form-submit'));

    // handleSubmit ส่ง (values, event) — ตรวจเฉพาะค่าแรก
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        { name: 'ห้องปฏิบัติการ A', customerId: null },
        expect.anything(),
      ),
    );
  });

  it('แสดงค่าตั้งต้นในโหมดแก้ไข', () => {
    render(
      <LocationForm defaultValues={{ name: 'อาคาร B' }} onSubmit={vi.fn()} />,
    );

    expect(screen.getByLabelText('ชื่อสถานที่ *')).toHaveValue('อาคาร B');
  });

  it('เรียก onCancel เมื่อกดยกเลิก และซ่อนปุ่มยกเลิกเมื่อไม่ส่ง onCancel', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const { rerender } = render(
      <LocationForm onSubmit={vi.fn()} onCancel={onCancel} />,
    );

    await user.click(screen.getByRole('button', { name: 'ยกเลิก' }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    rerender(<LocationForm onSubmit={vi.fn()} />);
    expect(
      screen.queryByRole('button', { name: 'ยกเลิก' }),
    ).not.toBeInTheDocument();
  });
});
