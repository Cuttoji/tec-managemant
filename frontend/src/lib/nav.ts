import {
  KeyRound,
  LayoutDashboard,
  MapPin,
  Package,
  Upload,
  Users,
  Wrench,
  FileText,
  type LucideIcon,
} from 'lucide-react';

import { has, hasRole } from '@/lib/permissions';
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
  { href: '/locations', label: 'สถานที่', icon: MapPin, testId: 'nav-locations' },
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
