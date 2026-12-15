'use client';

import { MobileNav } from '@/components/layout/mobile-nav';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { UserMenu } from '@/components/layout/user-menu';

export function Topbar() {
  return (
    <header
      data-testid="topbar"
      className="sticky top-0 z-10 flex h-14 items-center justify-between gap-2 border-b border-border bg-background/95 px-4 backdrop-blur"
    >
      <div className="flex items-center gap-2 md:hidden">
        <MobileNav />
        <span className="font-semibold">Tec Manage</span>
      </div>
      <div className="hidden md:block" />
      <div className="flex items-center gap-1">
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
