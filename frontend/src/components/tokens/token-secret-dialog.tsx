'use client';

import * as React from 'react';
import { Check, Copy } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

/** แสดง plaintext token ครั้งเดียวหลังสร้าง — backend ไม่คืนค่ากลับมาอีก */
export function TokenSecretDialog({
  token,
  open,
  onOpenChange,
}: {
  token: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [copied, setCopied] = React.useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setCopied(false);
    onOpenChange(nextOpen);
  }

  async function handleCopy() {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>สร้าง token สำเร็จ</DialogTitle>
          <DialogDescription>
            คัดลอก token นี้เก็บไว้ — ระบบจะแสดงเพียงครั้งเดียวและไม่สามารถดูได้อีก
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-md border border-border bg-muted/40 p-3">
          <code data-testid="token-secret" className="block break-all text-sm">
            {token}
          </code>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => void handleCopy()}>
            {copied ? <Check /> : <Copy />}
            {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
          </Button>
          <Button
            type="button"
            data-testid="token-secret-close"
            onClick={() => onOpenChange(false)}
          >
            เสร็จสิ้น
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
