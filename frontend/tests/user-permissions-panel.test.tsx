import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { UserPermissionsPanel } from '@/components/users/user-permissions-panel';
import { permissionLabel } from '@/components/users/user-table';
import {
  DEFAULT_TECHNICIAN_PERMISSIONS,
  GRANTABLE_PERMISSIONS,
} from '@/lib/validators';
import type { User } from '@/lib/types';

// ─── mock dependencies (SWR hook + mutation fns + toast) ──────────────────────
const state = vi.hoisted(() => ({
  mutate: vi.fn(),
  grantPermission: vi.fn(),
  revokePermission: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  hook: {
    data: { permissions: [] } as { permissions: string[] } | undefined,
    error: undefined as Error | undefined,
    isLoading: false,
  },
}));

vi.mock('@/hooks/useUsers', () => ({
  useUserPermissions: () => ({
    data: state.hook.data,
    error: state.hook.error,
    isLoading: state.hook.isLoading,
    mutate: state.mutate,
  }),
  grantPermission: state.grantPermission,
  revokePermission: state.revokePermission,
}));

vi.mock('sonner', () => ({
  toast: { success: state.toastSuccess, error: state.toastError },
}));

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: '2',
    name: 'ช่างสมชาย',
    email: 'tech@example.com',
    role: 'TECHNICIAN',
    isActive: true,
    permissions: [],
    primarySkill: null,
    ...overrides,
  };
}

describe('UserPermissionsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.mutate.mockResolvedValue(undefined);
    state.grantPermission.mockResolvedValue({ permission: 'asset:edit' });
    state.revokePermission.mockResolvedValue({ ok: true });
    state.hook = { data: { permissions: [] }, error: undefined, isLoading: false };
  });

  it('แสดงชื่อผู้ใช้ที่กำลังจัดการสิทธิ์', () => {
    render(<UserPermissionsPanel user={makeUser({ name: 'ช่างสมชาย' })} onChanged={vi.fn()} />);

    expect(screen.getByTestId('user-permissions-panel')).toBeInTheDocument();
    expect(screen.getByText('ช่างสมชาย')).toBeInTheDocument();
  });

  it('แสดง DEFAULT permissions เป็นป้ายพื้นฐานแบบเพิกถอนไม่ได้ (ไม่มีปุ่ม toggle)', () => {
    render(<UserPermissionsPanel user={makeUser()} onChanged={vi.fn()} />);

    expect(screen.getByText('สิทธิ์พื้นฐาน (เพิกถอนไม่ได้)')).toBeInTheDocument();
    for (const permission of DEFAULT_TECHNICIAN_PERMISSIONS) {
      expect(screen.getByText(permissionLabel(permission))).toBeInTheDocument();
      expect(
        screen.queryByTestId(`permission-toggle-${permission}`),
      ).not.toBeInTheDocument();
    }
  });

  it('แสดง GRANTABLE permissions พร้อมปุ่ม toggle (เริ่มต้นยังไม่ได้รับสิทธิ์)', () => {
    render(<UserPermissionsPanel user={makeUser()} onChanged={vi.fn()} />);

    expect(screen.getByText('สิทธิ์ที่มอบเพิ่มได้')).toBeInTheDocument();
    for (const permission of GRANTABLE_PERMISSIONS) {
      const toggle = screen.getByTestId(`permission-toggle-${permission}`);
      expect(toggle).toHaveTextContent('มอบสิทธิ์');
      expect(toggle).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('กด toggle ของสิทธิ์ที่ยังไม่ได้รับ → เรียก grantPermission ด้วย permission ที่ถูกต้อง', async () => {
    const user = userEvent.setup();
    const onChanged = vi.fn().mockResolvedValue(undefined);
    render(<UserPermissionsPanel user={makeUser({ id: '5' })} onChanged={onChanged} />);

    await user.click(screen.getByTestId('permission-toggle-asset:edit'));

    await waitFor(() =>
      expect(state.grantPermission).toHaveBeenCalledWith('5', 'asset:edit'),
    );
    expect(state.revokePermission).not.toHaveBeenCalled();
    expect(state.mutate).toHaveBeenCalledTimes(1);
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it('กด toggle ของสิทธิ์ที่ได้รับแล้ว → เรียก revokePermission ด้วย permission ที่ถูกต้อง', async () => {
    const user = userEvent.setup();
    state.hook = { data: { permissions: ['location:manage'] }, error: undefined, isLoading: false };
    render(<UserPermissionsPanel user={makeUser({ id: '5' })} onChanged={vi.fn()} />);

    const toggle = screen.getByTestId('permission-toggle-location:manage');
    expect(toggle).toHaveTextContent('เพิกถอน');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');

    await user.click(toggle);

    await waitFor(() =>
      expect(state.revokePermission).toHaveBeenCalledWith('5', 'location:manage'),
    );
    expect(state.grantPermission).not.toHaveBeenCalled();
  });

  it('ใช้ user.permissions เป็นค่าตั้งต้นเมื่อ hook ยังไม่มีข้อมูล', () => {
    state.hook = { data: undefined, error: undefined, isLoading: false };
    render(
      <UserPermissionsPanel
        user={makeUser({ permissions: ['asset:edit'] })}
        onChanged={vi.fn()}
      />,
    );

    expect(screen.getByTestId('permission-toggle-asset:edit')).toHaveTextContent('เพิกถอน');
  });

  it('แสดง loading state ขณะโหลดสิทธิ์', () => {
    state.hook = { data: undefined, error: undefined, isLoading: true };
    render(<UserPermissionsPanel user={makeUser()} onChanged={vi.fn()} />);

    expect(screen.getByTestId('loading-state')).toBeInTheDocument();
    expect(
      screen.queryByTestId('permission-toggle-asset:edit'),
    ).not.toBeInTheDocument();
  });

  it('แสดง error state เมื่อโหลดสิทธิ์ไม่สำเร็จ', () => {
    state.hook = {
      data: undefined,
      error: new Error('network'),
      isLoading: false,
    };
    render(<UserPermissionsPanel user={makeUser()} onChanged={vi.fn()} />);

    expect(screen.getByTestId('error-state')).toBeInTheDocument();
    expect(screen.getByText('โหลดสิทธิ์ไม่สำเร็จ')).toBeInTheDocument();
  });
});
