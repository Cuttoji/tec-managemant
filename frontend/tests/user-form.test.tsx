import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { UserForm } from '@/components/users/user-form';

describe('UserForm (create)', () => {
  it('แสดงข้อความ validation ครบเมื่อส่งฟอร์มว่าง', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<UserForm mode="create" onSubmit={onSubmit} />);

    await user.click(screen.getByTestId('user-form-submit'));

    expect(await screen.findByText('กรุณากรอกชื่อ')).toBeInTheDocument();
    expect(screen.getByText('กรุณากรอกอีเมล')).toBeInTheDocument();
    expect(
      screen.getByText('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('เรียก onSubmit ด้วย payload ที่ถูกต้อง (role เริ่มต้น TECHNICIAN)', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<UserForm mode="create" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('ชื่อ *'), 'ผู้ใช้ใหม่');
    await user.type(screen.getByLabelText('อีเมล *'), 'new@example.com');
    await user.type(screen.getByLabelText('รหัสผ่าน *'), 'secret123');
    await user.click(screen.getByTestId('user-form-submit'));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'ผู้ใช้ใหม่',
          email: 'new@example.com',
          password: 'secret123',
          role: 'TECHNICIAN',
        }),
        expect.anything(),
      ),
    );
  });

  it('ใช้ค่า defaultValues ที่ส่งมาในโหมด create', () => {
    render(
      <UserForm
        mode="create"
        defaultValues={{ name: 'ช่างใหม่', email: 'x@example.com' }}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('ชื่อ *')).toHaveValue('ช่างใหม่');
    expect(screen.getByLabelText('อีเมล *')).toHaveValue('x@example.com');
  });
});

describe('UserForm (edit)', () => {
  it('แสดงอีเมลแบบอ่านอย่างเดียว (disabled)', () => {
    render(
      <UserForm
        mode="edit"
        defaultValues={{ name: 'ช่างสมชาย', email: 'tech@example.com' }}
        onSubmit={vi.fn()}
      />,
    );

    const email = screen.getByLabelText('อีเมล');
    expect(email).toHaveValue('tech@example.com');
    expect(email).toBeDisabled();
  });

  it('เรียก onSubmit ด้วย name/primarySkill ที่แก้ไข', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <UserForm
        mode="edit"
        defaultValues={{
          name: 'ช่างสมชาย',
          email: 'tech@example.com',
          primarySkill: 'ปริ้นเตอร์',
        }}
        onSubmit={onSubmit}
      />,
    );

    await user.click(screen.getByTestId('user-form-submit'));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'ช่างสมชาย',
          primarySkill: 'ปริ้นเตอร์',
        }),
        expect.anything(),
      ),
    );
  });
});
