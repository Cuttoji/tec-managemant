import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { UserTable, RoleBadge } from '@/components/users/user-table';
import type { User } from '@/lib/types';

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: '1',
    name: 'สมชาย ใจดี',
    email: 'somchai@example.com',
    role: 'TECHNICIAN',
    isActive: true,
    permissions: [],
    primarySkill: null,
    ...overrides,
  };
}

const handlers = {
  onEdit: vi.fn(),
  onManagePermissions: vi.fn(),
  onDeactivate: vi.fn(),
};

function renderTable(users: User[]) {
  return render(<UserTable users={users} {...handlers} />);
}

describe('UserTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('แสดงหัวคอลัมน์ครบถ้วนตามสัญญา', () => {
    renderTable([makeUser()]);

    for (const header of ['ชื่อ', 'อีเมล', 'บทบาท', 'ทักษะหลัก', 'สิทธิ์']) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }
  });

  it('แสดงหนึ่งแถวต่อหนึ่งผู้ใช้จาก props พร้อมชื่อและอีเมล', () => {
    renderTable([
      makeUser({ id: '1', name: 'สมชาย ใจดี', email: 'a@example.com' }),
      makeUser({ id: '2', name: 'สมหญิง ตั้งใจ', email: 'b@example.com' }),
    ]);

    expect(screen.getAllByTestId('user-row')).toHaveLength(2);
    expect(screen.getByText('สมชาย ใจดี')).toBeInTheDocument();
    expect(screen.getByText('a@example.com')).toBeInTheDocument();
    expect(screen.getByText('สมหญิง ตั้งใจ')).toBeInTheDocument();
  });

  it('แสดงบทบาทเป็นป้ายภาษาไทยทั้ง ADMIN และ TECHNICIAN', () => {
    renderTable([
      makeUser({ id: '1', role: 'ADMIN' }),
      makeUser({ id: '2', role: 'TECHNICIAN' }),
    ]);

    expect(screen.getByText('ผู้ดูแลระบบ')).toBeInTheDocument();
    expect(screen.getByText('ช่างเทคนิค')).toBeInTheDocument();
  });

  it('แสดง chips ของสิทธิ์เป็นป้ายภาษาไทย', () => {
    renderTable([makeUser({ permissions: ['asset:edit', 'location:manage'] })]);

    expect(screen.getByText('แก้ไขครุภัณฑ์')).toBeInTheDocument();
    expect(screen.getByText('จัดการสถานที่')).toBeInTheDocument();
  });

  it('แสดงชื่อ permission ดิบเมื่อไม่มีป้ายแปล', () => {
    renderTable([makeUser({ permissions: ['custom:permission'] })]);

    expect(screen.getByText('custom:permission')).toBeInTheDocument();
  });

  it('แสดง "—" แทนทักษะหลักเมื่อไม่มีค่า', () => {
    renderTable([makeUser({ primarySkill: null, permissions: ['asset:edit'] })]);

    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('แสดง "—" แทนรายการสิทธิ์เมื่อไม่มีสิทธิ์เลย', () => {
    renderTable([makeUser({ permissions: [], primarySkill: 'ปริ้นเตอร์' })]);

    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('ไม่แสดงแถวใดเลยเมื่อ users ว่าง แต่ยังคงหัวตาราง', () => {
    renderTable([]);

    expect(screen.queryAllByTestId('user-row')).toHaveLength(0);
    expect(screen.getByText('ชื่อ')).toBeInTheDocument();
    expect(screen.getByTestId('user-table')).toBeInTheDocument();
  });

  it('แสดงปุ่ม "จัดการสิทธิ์" เฉพาะผู้ใช้ role TECHNICIAN', () => {
    renderTable([
      makeUser({ id: '1', role: 'ADMIN' }),
      makeUser({ id: '2', role: 'TECHNICIAN' }),
    ]);

    expect(screen.getAllByTestId('user-edit-button')).toHaveLength(2);
    expect(screen.getAllByTestId('user-deactivate-button')).toHaveLength(2);
    // มีเพียงแถว TECHNICIAN เท่านั้นที่มีปุ่มจัดการสิทธิ์
    expect(screen.getAllByTestId('user-permissions-button')).toHaveLength(1);
  });

  it('เรียก handler ที่ถูกต้องพร้อมผู้ใช้ที่ถูกกด (แก้ไข/จัดการสิทธิ์/ปิดการใช้งาน)', async () => {
    const user = userEvent.setup();
    const target = makeUser({ id: '7', role: 'TECHNICIAN' });
    renderTable([target]);

    await user.click(screen.getByTestId('user-edit-button'));
    expect(handlers.onEdit).toHaveBeenCalledWith(target);

    await user.click(screen.getByTestId('user-permissions-button'));
    expect(handlers.onManagePermissions).toHaveBeenCalledWith(target);

    await user.click(screen.getByTestId('user-deactivate-button'));
    expect(handlers.onDeactivate).toHaveBeenCalledWith(target);
  });
});

describe('RoleBadge', () => {
  it.each([
    ['ADMIN', 'ผู้ดูแลระบบ'],
    ['TECHNICIAN', 'ช่างเทคนิค'],
  ] as const)('แสดงป้าย "%s" เป็นข้อความ "%s"', (role, label) => {
    render(<RoleBadge role={role} />);

    const badge = screen.getByText(label);
    expect(badge.tagName).toBe('SPAN');
  });
});
