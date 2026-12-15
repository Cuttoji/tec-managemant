'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useSession } from '@/hooks/useSession';
import { isActivePath, navItemsForUser } from '@/lib/nav';
import { cn } from '@/lib/utils';

/** เมนูนำทางสำหรับจอเล็ก (<768px) — sidebar ถูกซ่อนในโหมดนี้ */
export function MobileNav() {
  const pathname = usePathname();
  const { user } = useSession();
  const items = navItemsForUser(user);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label="เปิดเมนูนำทาง"
          data-testid="mobile-nav-trigger"
        >
          <Menu />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActivePath(pathname, item.href);
          return (
            <DropdownMenuItem key={item.href} asChild>
              <Link
                href={item.href}
                data-testid={`mobile-${item.testId}`}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex w-full items-center gap-2',
                  active && 'bg-secondary text-secondary-foreground',
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
