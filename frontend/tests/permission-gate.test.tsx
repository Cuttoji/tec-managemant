import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

import { PermissionGate } from '@/components/shared/permission-gate';
import { useSession } from '@/hooks/useSession';
import type { SessionUser } from '@/lib/types';

vi.mock('@/hooks/useSession');

const mockedUseSession = vi.mocked(useSession);

function mockSession(user: SessionUser | null, isLoading = false) {
  mockedUseSession.mockReturnValue({
    session: user ? { user } : null,
    user,
    isLoading,
    error: undefined,
    mutate: vi.fn(),
  } as unknown as ReturnType<typeof useSession>);
}

const technician: SessionUser = {
  id: 'u1',
  name: 'ช่างสมชาย',
  email: 'tech@example.com',
  role: 'TECHNICIAN',
  permissions: ['maintenance:claim'],
};

const admin: SessionUser = {
  id: 'u2',
  name: 'ผู้ดูแล',
  email: 'admin@example.com',
  role: 'ADMIN',
  permissions: [],
};

describe('PermissionGate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('แสดง children เมื่อมี permission ที่ตรง', () => {
    mockSession(technician);
    render(
      <PermissionGate permission="maintenance:claim">
        <button type="button">รับงาน</button>
      </PermissionGate>,
    );

    expect(screen.getByText('รับงาน')).toBeInTheDocument();
  });

  it('ซ่อน children เมื่อไม่มี permission (mode hide)', () => {
    mockSession(technician);
    render(
      <PermissionGate permission="asset:approve">
        <button type="button">อนุมัติทรัพย์สิน</button>
      </PermissionGate>,
    );

    expect(screen.queryByText('อนุมัติทรัพย์สิน')).not.toBeInTheDocument();
  });

  it('ADMIN ผ่านได้ทุก permission แม้ permissions ว่าง', () => {
    mockSession(admin);
    render(
      <PermissionGate permission="asset:approve">
        <button type="button">อนุมัติทรัพย์สิน</button>
      </PermissionGate>,
    );

    expect(screen.getByText('อนุมัติทรัพย์สิน')).toBeInTheDocument();
  });

  it('mode disable แสดง wrapper ที่กดไม่ได้เมื่อไม่มีสิทธิ์', () => {
    mockSession(technician);
    render(
      <PermissionGate permission="asset:approve" mode="disable">
        <button type="button">อนุมัติทรัพย์สิน</button>
      </PermissionGate>,
    );

    const wrapper = screen.getByTestId('permission-gate-disabled');
    expect(wrapper).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('อนุมัติทรัพย์สิน')).toBeInTheDocument();
  });

  it('ไม่แสดงอะไรระหว่างโหลด session', () => {
    mockSession(null, true);
    render(
      <PermissionGate permission="asset:approve">
        <button type="button">อนุมัติทรัพย์สิน</button>
      </PermissionGate>,
    );

    expect(screen.queryByText('อนุมัติทรัพย์สิน')).not.toBeInTheDocument();
  });
});
