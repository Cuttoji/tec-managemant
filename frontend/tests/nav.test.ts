import { describe, it, expect } from 'vitest';

import { NAV_ITEMS, navItemsForUser, isActivePath } from '@/lib/nav';
import type { Permission, Role } from '@/lib/types';

function makeUser(role: Role, permissions: Permission[] = []) {
  return { role, permissions };
}

const admin = makeUser('ADMIN');
// TECHNICIAN มี stock:view เป็นสิทธิ์พื้นฐาน (SPEC §7) — จึงเห็นเมนูสต็อก
const technician = makeUser('TECHNICIAN', ['stock:view']);
const importer = makeUser('TECHNICIAN', ['stock:view', 'import:run']);

const TECHNICIAN_MENU = [
  'nav-dashboard',
  'nav-assets',
  'nav-maintenance',
  'nav-parts',
  'nav-stock',
  'nav-claims',
  'nav-locations',
  'nav-customers',
  'nav-contracts',
  'nav-reports',
];

// เมนูที่เห็นได้โดยไม่ต้องมี role/permission (ผู้ใช้ null)
const PUBLIC_MENU = [
  'nav-dashboard',
  'nav-assets',
  'nav-maintenance',
  'nav-locations',
  'nav-customers',
  'nav-contracts',
  'nav-reports',
];

describe('navItemsForUser', () => {
  it('ADMIN เห็นเมนูครบทุกอัน', () => {
    const ids = navItemsForUser(admin).map((item) => item.testId);

    expect(ids).toHaveLength(NAV_ITEMS.length);
    for (const id of ['nav-users', 'nav-import', 'nav-tokens']) {
      expect(ids).toContain(id);
    }
  });

  it('TECHNICIAN ที่ไม่มีสิทธิ์พิเศษเห็นเมนูพื้นฐานพร้อมเมนูสต็อก (stock:view)', () => {
    const ids = navItemsForUser(technician).map((item) => item.testId);

    expect(ids).toEqual(TECHNICIAN_MENU);
  });

  it('ซ่อนเมนู users/tokens จาก TECHNICIAN (ต้องเป็น ADMIN)', () => {
    const ids = navItemsForUser(technician).map((item) => item.testId);

    expect(ids).not.toContain('nav-users');
    expect(ids).not.toContain('nav-tokens');
  });

  it('TECHNICIAN ที่ได้รับ import:run เห็นเมนูนำเข้าข้อมูลเพิ่ม', () => {
    const ids = navItemsForUser(importer).map((item) => item.testId);

    expect(ids).toContain('nav-import');
  });

  it('ไม่ระบุผู้ใช้ (null) เห็นเฉพาะเมนูที่ไม่ผูก role/permission', () => {
    const ids = navItemsForUser(null).map((item) => item.testId);

    expect(ids).toEqual(PUBLIC_MENU);
  });
});

describe('isActivePath', () => {
  it('เมนูแดชบอร์ด active เฉพาะ path "/" เท่านั้น', () => {
    expect(isActivePath('/', '/')).toBe(true);
    expect(isActivePath('/assets', '/')).toBe(false);
  });

  it('เมนูย่อย active เมื่อ path ตรงหรือมี path ย่อยต่อท้าย', () => {
    expect(isActivePath('/assets', '/assets')).toBe(true);
    expect(isActivePath('/assets/123', '/assets')).toBe(true);
    expect(isActivePath('/assets-archive', '/assets')).toBe(false);
  });
});
