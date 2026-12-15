import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { MobileNav } from '@/components/layout/mobile-nav';
import { useSession } from '@/hooks/useSession';
import type { SessionUser } from '@/lib/types';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('@/hooks/useSession');

const mockedUseSession = vi.mocked(useSession);

function mockSession(user: SessionUser | null) {
  mockedUseSession.mockReturnValue({
    session: user ? { user } : null,
    user,
    isLoading: false,
    error: undefined,
    mutate: vi.fn(),
  } as unknown as ReturnType<typeof useSession>);
}

const admin: SessionUser = {
  id: 'u2',
  name: 'ผู้ดูแล',
  email: 'admin@example.com',
  role: 'ADMIN',
  permissions: [],
};

const technician: SessionUser = {
  id: 'u1',
  name: 'ช่างสมชาย',
  email: 'tech@example.com',
  role: 'TECHNICIAN',
  permissions: [],
};

describe('MobileNav', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('แสดงปุ่มเปิดเมนูนำทางพร้อม aria-label สำหรับผู้ช่วยการเข้าถึง', () => {
    mockSession(admin);
    render(<MobileNav />);

    expect(screen.getByTestId('mobile-nav-trigger')).toHaveAttribute(
      'aria-label',
      'เปิดเมนูนำทาง',
    );
  });

  it('เปิดเมนูแล้วเห็นเมนูครบทุกอันสำหรับ ADMIN', async () => {
    const user = userEvent.setup();
    mockSession(admin);
    render(<MobileNav />);

    await user.click(screen.getByTestId('mobile-nav-trigger'));

    expect(await screen.findByTestId('mobile-nav-users')).toBeInTheDocument();
    expect(screen.getByTestId('mobile-nav-tokens')).toBeInTheDocument();
    expect(screen.getByTestId('mobile-nav-import')).toBeInTheDocument();
  });

  it('ไม่แสดงเมนู users/tokens สำหรับ TECHNICIAN', async () => {
    const user = userEvent.setup();
    mockSession(technician);
    render(<MobileNav />);

    await user.click(screen.getByTestId('mobile-nav-trigger'));

    expect(await screen.findByTestId('mobile-nav-dashboard')).toBeInTheDocument();
    expect(screen.queryByTestId('mobile-nav-users')).not.toBeInTheDocument();
    expect(screen.queryByTestId('mobile-nav-tokens')).not.toBeInTheDocument();
  });

  it('ตั้ง aria-current="page" ที่เมนูแดชบอร์ดเมื่ออยู่ที่ path "/"', async () => {
    const user = userEvent.setup();
    mockSession(admin);
    render(<MobileNav />);

    await user.click(screen.getByTestId('mobile-nav-trigger'));

    expect(await screen.findByTestId('mobile-nav-dashboard')).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
