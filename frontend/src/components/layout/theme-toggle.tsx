'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';

import { Button } from '@/components/ui/button';

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  // ใช้ CSS จัดการการแสดงไอคอนตามคลาส .dark → ไม่ต้องมี state + effect (กัน hydration mismatch)
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="สลับโหมดสว่าง/มืด"
      data-testid="theme-toggle"
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
    >
      <Sun className="hidden dark:block" />
      <Moon className="block dark:hidden" />
    </Button>
  );
}
