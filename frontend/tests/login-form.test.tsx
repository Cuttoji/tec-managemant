import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { LoginForm } from '@/components/auth/login-form';

// LoginForm ใช้ useRouter — mock เพื่อไม่ต้องมี router จริงใน jsdom
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

describe('LoginForm (validation)', () => {
  it('แสดงข้อความภาษาไทยเมื่อไม่ได้กรอกอีเมล/รหัสผ่าน', async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.click(screen.getByTestId('login-submit'));

    expect(await screen.findByText('กรุณากรอกอีเมล')).toBeInTheDocument();
    expect(screen.getByText('กรุณากรอกรหัสผ่าน')).toBeInTheDocument();
  });

  it('แสดงข้อความเมื่อรูปแบบอีเมลไม่ถูกต้อง', async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByTestId('login-email'), 'not-an-email');
    await user.type(screen.getByTestId('login-password'), 'secret123');
    await user.click(screen.getByTestId('login-submit'));

    expect(await screen.findByText('รูปแบบอีเมลไม่ถูกต้อง')).toBeInTheDocument();
    expect(screen.queryByText('กรุณากรอกรหัสผ่าน')).not.toBeInTheDocument();
  });
});
