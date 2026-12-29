'use client';

import {
  BarChart3, Boxes, Building2, Gauge, Home, LogOut, Menu, Printer, Receipt, Settings, Wrench, type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS: { href: string; label: string; icon: LucideIcon; admin?: boolean }[] = [
  { href: '/', label: 'หน้าแรก', icon: Home },
  { href: '/repairs', label: 'งานซ่อม', icon: Wrench },
  { href: '/meters', label: 'มิเตอร์', icon: Gauge },
  { href: '/billing', label: 'ยอดเรียกเก็บ', icon: Receipt, admin: true },
  { href: '/stock', label: 'อะไหล่', icon: Boxes },
  { href: '/assets', label: 'ครุภัณฑ์', icon: Printer },
  { href: '/customers', label: 'ลูกค้า', icon: Building2 },
  { href: '/reports', label: 'รายงาน', icon: BarChart3 },
  { href: '/settings/users', label: 'ตั้งค่า', icon: Settings, admin: true },
];

function Links({ admin }: { admin: boolean }) {
  const path = usePathname();
  const isCurrent = (href: string) => (href === '/' ? path === '/' : path.startsWith(`/${href.split('/')[1]}`));
  return (
    <ul className="space-y-0.5">
      {ITEMS.filter((item) => admin || !item.admin).map(({ href, label, icon: Icon }) => (
        <li key={href}>
          <Link
            href={href} aria-current={isCurrent(href) ? 'page' : undefined}
            className="flex min-h-10 items-center gap-3 rounded-md px-3 hover:bg-desk aria-[current=page]:bg-brand aria-[current=page]:text-white"
          >
            <Icon className="size-[18px]" aria-hidden />{label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Nav({ name, admin, logo, logout }: {
  name: string; admin: boolean; logo: React.ReactNode; logout: () => Promise<void>;
}) {
  const path = usePathname();
  const account = (
    <form action={logout} className="flex items-center justify-between gap-2 border-t pt-3">
      <span className="truncate px-3 text-sm">{name}<span className="block text-faint">{admin ? 'ผู้ดูแล' : 'ช่าง'}</span></span>
      <button className="btn btn-small" title="ออกจากระบบ"><LogOut aria-hidden /><span className="sr-only">ออกจากระบบ</span></button>
    </form>
  );
  return (
    <>
      <aside className="no-print sticky top-0 hidden h-dvh w-56 shrink-0 flex-col justify-between border-r bg-paper p-3 md:flex">
        <nav aria-label="เมนูหลัก"><Link href="/" className="mb-4 block px-3 pt-2">{logo}</Link><Links admin={admin} /></nav>
        {account}
      </aside>
      {/* key: a new page closes the menu */}
      <details key={path} className="no-print sticky top-0 z-20 border-b bg-paper md:hidden">
        <summary className="flex min-h-14 list-none items-center justify-between px-4 [&::-webkit-details-marker]:hidden">
          {logo}<span className="btn"><Menu aria-hidden />เมนู</span>
        </summary>
        <nav aria-label="เมนูหลัก" className="space-y-3 border-t p-3"><Links admin={admin} />{account}</nav>
      </details>
    </>
  );
}
