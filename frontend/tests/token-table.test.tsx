import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TokenTable, TokenStatusBadge } from '@/components/tokens/token-table';
import type { ApiToken } from '@/lib/types';

function makeToken(overrides: Partial<ApiToken> = {}): ApiToken {
  return {
    id: 1,
    name: 'ระบบ ERP',
    prefix: 'tec_abcd',
    userId: 1,
    isActive: true,
    lastUsedAt: null,
    expiresAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

const onRevoke = vi.fn();

function renderTable(tokens: ApiToken[]) {
  return render(<TokenTable tokens={tokens} onRevoke={onRevoke} />);
}

describe('TokenTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('แสดงหัวคอลัมน์ครบถ้วนตามสัญญา', () => {
    renderTable([makeToken()]);

    for (const header of ['ชื่อ', 'คำนำหน้า', 'สถานะ', 'ใช้ล่าสุด', 'หมดอายุ', 'สร้างเมื่อ']) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }
  });

  it('แสดงหนึ่งแถวต่อหนึ่ง token พร้อมชื่อและคำนำหน้า', () => {
    renderTable([
      makeToken({ id: 1, name: 'ระบบ ERP', prefix: 'tec_aaaa' }),
      makeToken({ id: 2, name: 'ระบบสต็อก', prefix: 'tec_bbbb' }),
    ]);

    expect(screen.getAllByTestId('token-row')).toHaveLength(2);
    expect(screen.getByText('ระบบ ERP')).toBeInTheDocument();
    expect(screen.getByText('ระบบสต็อก')).toBeInTheDocument();
    expect(screen.getByText('tec_aaaa…')).toBeInTheDocument();
  });

  it('แสดงสถานะเป็นป้ายภาษาไทยทั้งใช้งานและเพิกถอนแล้ว', () => {
    renderTable([
      makeToken({ id: 1, isActive: true }),
      makeToken({ id: 2, isActive: false }),
    ]);

    expect(screen.getByText('ใช้งาน')).toBeInTheDocument();
    expect(screen.getByText('เพิกถอนแล้ว')).toBeInTheDocument();
  });

  it('แสดง "ไม่หมดอายุ" เมื่อ expiresAt เป็น null', () => {
    renderTable([makeToken({ expiresAt: null })]);

    expect(screen.getByText('ไม่หมดอายุ')).toBeInTheDocument();
  });

  it('แสดงปุ่ม "เพิกถอน" เฉพาะ token ที่ยังใช้งานอยู่', () => {
    renderTable([
      makeToken({ id: 1, isActive: true }),
      makeToken({ id: 2, isActive: false }),
    ]);

    expect(screen.getAllByTestId('token-revoke-button')).toHaveLength(1);
  });

  it('เรียก onRevoke พร้อม token ที่ถูกกด', async () => {
    const user = userEvent.setup();
    const target = makeToken({ id: 9, name: 'API ภายนอก' });
    renderTable([target]);

    await user.click(screen.getByTestId('token-revoke-button'));

    expect(onRevoke).toHaveBeenCalledWith(target);
  });

  it('ไม่แสดงแถวใดเลยเมื่อ tokens ว่าง แต่ยังคงหัวตาราง', () => {
    renderTable([]);

    expect(screen.queryAllByTestId('token-row')).toHaveLength(0);
    expect(screen.getByTestId('token-table')).toBeInTheDocument();
  });
});

describe('TokenStatusBadge', () => {
  it.each([
    [true, 'ใช้งาน'],
    [false, 'เพิกถอนแล้ว'],
  ] as const)('แสดงข้อความ "%s" เป็น "%s"', (active, label) => {
    render(<TokenStatusBadge active={active} />);

    expect(screen.getByText(label).tagName).toBe('SPAN');
  });
});
