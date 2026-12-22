import {
  Boxes,
  Building2,
  ClipboardList,
  CreditCard,
  FileText,
  KeyRound,
  LayoutDashboard,
  MapPin,
  Package,
  Upload,
  Users,
  Warehouse,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

import { has, hasRole, isAdmin } from '@/lib/permissions';
import type { Permission, Role, SessionUser } from '@/lib/types';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  role?: Role;
  permission?: Permission;
  testId: string;
}

export const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'แดชบอร์ด', icon: LayoutDashboard, testId: 'nav-dashboard' },
  { href: '/assets', label: 'ครุภัณฑ์', icon: Package, testId: 'nav-assets' },
  {
    href: '/maintenance',
    label: 'งานซ่อมบำรุง',
    icon: Wrench,
    testId: 'nav-maintenance',
  },
  {
    href: '/parts',
    label: 'วัสดุ/อะไหล่',
    icon: Boxes,
    permission: 'stock:view',
    testId: 'nav-parts',
  },
  {
    href: '/stock',
    label: 'สต็อก',
    icon: Warehouse,
    permission: 'stock:view',
    testId: 'nav-stock',
  },
  {
    href: '/claims',
    label: 'เคลม',
    icon: ClipboardList,
    permission: 'stock:view',
    testId: 'nav-claims',
  },
  {
    href: '/loaner-loans',
    label: 'ยืม-คืนเครื่องยืม',
    icon: CreditCard,
    permission: 'loaner:manage',
    testId: 'nav-loaner-loans',
  },
  { href: '/locations', label: 'สถานที่', icon: MapPin, testId: 'nav-locations' },
  { href: '/customers', label: 'ลูกค้า', icon: Building2, testId: 'nav-customers' },
  { href: '/contracts', label: 'สัญญา', icon: FileText, testId: 'nav-contracts' },
  { href: '/users', label: 'ผู้ใช้งาน', icon: Users, role: 'ADMIN', testId: 'nav-users' },
  {
    href: '/import',
    label: 'นำเข้าข้อมูล',
    icon: Upload,
    permission: 'import:run',
    testId: 'nav-import',
  },
  { href: '/tokens', label: 'API Tokens', icon: KeyRound, role: 'ADMIN', testId: 'nav-tokens' },
  { href: '/reports', label: 'สรุปรายงาน', icon: FileText, testId: 'nav-reports' },
];

export function isActivePath(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

type UserLike = Pick<SessionUser, 'role' | 'permissions'> | null | undefined;

/** กรองเมนูตามสิทธิ์ (UX เท่านั้น — backend ยังตรวจซ้ำ) */
export function navItemsForUser(user: UserLike): NavItem[] {
  return NAV_ITEMS.filter((item) => {
    if (item.role && !hasRole(user, item.role)) return false;
    if (item.permission && !has(user, item.permission)) return false;
    return true;
  });
}

/** รีเฟรชรายการเมนูให้ทันสมัย (call หลังจากการเปลี่ยนสิทธิ์) */
export function revalidateNav(user: UserLike): NavItem[] {
  return navItemsForUser(user);
}
