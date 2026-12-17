'use client';

import { Menu, Wrench } from 'lucide-react';

import { MobileNav } from '@/components/layout/mobile-nav';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { UserMenu } from '@/components/layout/user-menu';
import { Button } from '@/components/ui/button';

export function Topbar({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  return (
    <header
      data-testid="topbar"
      className="sticky top-0 z-10 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur md:px-6"
    >
      <div className="flex items-center gap-2">
        <div className="md:hidden">
          <MobileNav />
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="hidden md:inline-flex"
          onClick={onOpenSidebar}
          aria-label="เปิดเมนูนำทาง"
          data-testid="desktop-nav-trigger"
        >
          <Menu />
        </Button>
        <div className="flex items-center gap-2 border-l border-border pl-3 md:pl-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Wrench className="h-4 w-4" />
          </span>
          <div className="hidden sm:block">
            <p className="text-sm font-semibold leading-tight">Tec Manage</p>
            <p className="text-[11px] text-muted-foreground">ศูนย์จัดการครุภัณฑ์</p>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
