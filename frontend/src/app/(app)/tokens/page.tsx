'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';

import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { TokenForm } from '@/components/tokens/token-form';
import { TokenSecretDialog } from '@/components/tokens/token-secret-dialog';
import { TokenTable } from '@/components/tokens/token-table';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useSession } from '@/hooks/useSession';
import { createToken, revokeToken, useTokens, type CreatedApiToken } from '@/hooks/useTokens';
import { ApiError } from '@/lib/api';
import { isAdmin } from '@/lib/permissions';
import type { ApiToken } from '@/lib/types';
import type { ApiTokenInput } from '@/lib/validators';

export default function TokensPage() {
  const { user, isLoading: sessionLoading } = useSession();
  const admin = isAdmin(user);
  const { data, error, isLoading, mutate } = useTokens(admin);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [created, setCreated] = React.useState<CreatedApiToken | null>(null);
  const [revoking, setRevoking] = React.useState<ApiToken | null>(null);

  if (sessionLoading) {
    return <LoadingState label="กำลังตรวจสอบสิทธิ์การเข้าใช้งาน..." />;
  }

  if (!admin) {
    return (
      <div data-testid="tokens-page" className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">API Tokens</h1>
          <p className="text-muted-foreground">จัดการ token สำหรับระบบภายนอก</p>
        </div>
        <EmptyState
          title="ไม่มีสิทธิ์เข้าถึง"
          description="หน้านี้สำหรับผู้ดูแลระบบ (ADMIN) เท่านั้น"
        />
      </div>
    );
  }

  const items = data ?? [];

  async function handleCreate(values: ApiTokenInput) {
    try {
      const res = await createToken(values);
      setCreateOpen(false);
      setCreated(res);
      toast.success('สร้าง token สำเร็จ');
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'สร้าง token ไม่สำเร็จ');
    }
  }

  async function handleRevoke() {
    if (!revoking) return;
    try {
      await revokeToken(revoking.id);
      toast.success('เพิกถอน token สำเร็จ');
      setRevoking(null);
      await mutate();
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        toast.error('ไม่พบ token ที่ต้องการเพิกถอน');
      } else {
        toast.error(err instanceof Error ? err.message : 'เพิกถอน token ไม่สำเร็จ');
      }
    }
  }

  return (
    <div data-testid="tokens-page" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">API Tokens</h1>
          <p className="text-muted-foreground">
            จัดการ token สำหรับระบบภายนอก (machine-to-machine)
          </p>
        </div>
        <Button data-testid="token-add-button" onClick={() => setCreateOpen(true)}>
          <Plus />
          สร้าง token
        </Button>
      </div>

      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState
          title="โหลดข้อมูลไม่สำเร็จ"
          description={error instanceof Error ? error.message : undefined}
        />
      ) : items.length === 0 ? (
        <EmptyState title="ยังไม่มี token" description="สร้าง token เพื่อเริ่มใช้งาน" />
      ) : (
        <TokenTable tokens={items} onRevoke={setRevoking} />
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>สร้าง API token</DialogTitle>
            <DialogDescription>
              token จะสืบทอดสิทธิ์จากบัญชีของคุณ — เก็บ plaintext ให้ปลอดภัย
            </DialogDescription>
          </DialogHeader>
          <TokenForm onSubmit={handleCreate} onCancel={() => setCreateOpen(false)} />
        </DialogContent>
      </Dialog>

      <TokenSecretDialog
        token={created?.token ?? null}
        open={created !== null}
        onOpenChange={(open) => {
          if (!open) setCreated(null);
        }}
      />

      <Dialog
        open={revoking !== null}
        onOpenChange={(open) => {
          if (!open) setRevoking(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>เพิกถอน token</DialogTitle>
            <DialogDescription>
              ยืนยันการเพิกถอน “{revoking?.name}” — ระบบภายนอกที่ใช้ token นี้จะเชื่อมต่อไม่ได้อีก
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevoking(null)}>
              ยกเลิก
            </Button>
            <Button
              variant="destructive"
              data-testid="token-revoke-confirm"
              onClick={() => void handleRevoke()}
            >
              เพิกถอน
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
