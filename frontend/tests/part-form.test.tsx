import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PartForm } from '@/components/parts/part-form';

describe('PartForm', () => {
  it('แสดงข้อความ validation เมื่อส่งฟอร์มโดยไม่กรอกรหัสและชื่อ', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PartForm onSubmit={onSubmit} />);

    await user.click(screen.getByTestId('part-form-submit'));

    expect(await screen.findByText('กรุณากรอกรหัส')).toBeInTheDocument();
    expect(screen.getByText('กรุณากรอกชื่อวัสดุ/อะไหล่')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('เรียก onSubmit ด้วยค่าที่กรอกในฟอร์ม', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<PartForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('รหัส *'), 'P-001');
    await user.type(screen.getByLabelText('ชื่อวัสดุ/อะไหล่ *'), 'ลูกกลิ้ง (Roller)');
    await user.selectOptions(screen.getByLabelText('ประเภท *'), 'CONSUMABLE');
    await user.type(screen.getByLabelText('จุดสั่งซื้อ (ขั้นต่ำ)'), '5');
    await user.click(screen.getByTestId('part-form-submit'));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        {
          code: 'P-001',
          name: 'ลูกกลิ้ง (Roller)',
          kind: 'CONSUMABLE',
          unit: 'ชิ้น',
          minQty: 5,
          isActive: true,
        },
        expect.anything(),
      ),
    );
  });

  it('แปลงค่า isActive จาก select เป็น boolean เมื่อเปลี่ยนเป็นปิดการใช้งาน', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<PartForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('รหัส *'), 'P-002');
    await user.type(screen.getByLabelText('ชื่อวัสดุ/อะไหล่ *'), 'ตัวอย่าง');
    await user.selectOptions(screen.getByLabelText('สถานะ'), 'false');
    await user.click(screen.getByTestId('part-form-submit'));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ isActive: false }),
        expect.anything(),
      ),
    );
  });

  it('แสดงค่าตั้งต้นในโหมดแก้ไข', () => {
    render(
      <PartForm
        defaultValues={{
          code: 'C-010',
          name: 'ผงหมึก',
          kind: 'CONSUMABLE',
          unit: 'กล่อง',
          minQty: 3,
          isActive: false,
        }}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('รหัส *')).toHaveValue('C-010');
    expect(screen.getByLabelText('ชื่อวัสดุ/อะไหล่ *')).toHaveValue('ผงหมึก');
    expect(screen.getByLabelText('ประเภท *')).toHaveValue('CONSUMABLE');
    expect(screen.getByLabelText('จุดสั่งซื้อ (ขั้นต่ำ)')).toHaveValue('3');
  });
});
