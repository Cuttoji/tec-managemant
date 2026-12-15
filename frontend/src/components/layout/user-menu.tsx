'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, LogOut, User as UserIcon } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useSession } from '@/hooks/useSession';
import { logout } from '@/lib/auth';
import type { Role } from '@/lib/types';

const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'ผู้ดูแลระบบ',
  TECHNICIAN: 'ช่างเทคนิค',
};

export function UserMenu() {
  const router = useRouter();
  const { user, mutate } = useSession();
  const [isPending, setIsPending] = React.useState(false);

  async function handleLogout() {
    if (isPending) return;
    setIsPending(true);
    try {
      await logout('/login');
      await mutate(null, { revalidate: false });
      router.replace('/login');
      router.refresh();
    } catch {
      toast.error('ออกจากระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      setIsPending(false);
    }
  }

  if (!user) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-9 gap-2 px-2"
          aria-label="เมนูผู้ใช้"
          data-testid="user-menu-trigger"
        >
          <UserIcon />
          <span className="hidden text-sm font-medium sm:inline">{user.name}</span>
          <ChevronDown className="h-4 w-4 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <div className="flex flex-col">
            <span className="text-sm font-medium">{user.name}</span>
            <span className="text-xs font-normal text-muted-foreground">
              {user.email}
            </span>
            <span className="mt-1 text-xs font-normal text-muted-foreground">
              {ROLE_LABEL[user.role] ?? user.role}
            </span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={isPending}
          data-testid="logout-button"
          className="text-destructive focus:text-destructive"
          onSelect={(event) => {
            event.preventDefault();
            void handleLogout();
          }}
        >
          <LogOut />
          {isPending ? 'กำลังออกจากระบบ...' : 'ออกจากระบบ'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
