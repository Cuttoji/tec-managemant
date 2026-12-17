'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Wrench, X } from 'lucide-react';

import { useSession } from '@/hooks/useSession';
import { isActivePath, navItemsForUser } from '@/lib/nav';
import { cn } from '@/lib/utils';

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const { user } = useSession();

  const visibleItems = navItemsForUser(user);

  if (!open) return null;

  return (
    <>
      <button
        type="button"
        aria-label="ปิดเมนูนำทาง"
        className="fixed inset-0 z-40 bg-black/20"
        onClick={onClose}
      />
      <aside
        data-testid="sidebar"
        className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[88vw] flex-col border-r border-border bg-card shadow-2xl"
      >
        <div className="flex h-14 items-center border-b border-border px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <Wrench className="h-5 w-5" />
            <span>Tec Manage</span>
          </Link>
          <button
            onClick={onClose}
            className="ml-auto rounded-full p-2 hover:bg-accent"
          >
            <X className="h-5 w-5 text-muted-foreground" />
            <span className="sr-only">Close sidebar</span>
          </button>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = isActivePath(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                data-testid={item.testId}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-secondary text-secondary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                )}
                onClick={onClose}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
