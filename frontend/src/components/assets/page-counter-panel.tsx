'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  createPageCounter,
  deletePageCounter,
  updatePageCounter,
  usePageHistory,
} from '@/hooks/usePageCounters';
import { useSession } from '@/hooks/useSession';
import { has, isAdmin } from '@/lib/permissions';
import type { PageCounter } from '@/lib/types';
import {
  pageCounterSchema,
  type PageCounterFormValues,
  type PageCounterInput,
} from '@/lib/validators';

const SOURCE_LABELS: Record<string, string> = {
  MANUAL: 'กรอกเอง',
  BRADMIN_IMPORT: 'นำเข้า BRAdmin',
};

const EMPTY_PAGE_COUNTER_FORM: PageCounterFormValues = {
  total: '',
  totalBw: '',
  totalColor: '',
  recordedAt: '',
};

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('th-TH');
}

function localDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-destructive" role="alert">
      {message}
    </p>
  );
}

/** กราฟเส้นแสดงแนวโน้มเลขหน้า (ขาวดำ + สี) — วาดเองด้วย SVG (ไม่มี chart lib) */
function PageHistoryChart({ items }: { items: PageCounter[] }) {
  if (items.length < 2) return null;

  const W = 640;
  const H = 220;
  const PAD_X = 40;
  const PAD_Y = 24;
  const innerW = W - PAD_X * 2;
  const innerH = H - PAD_Y * 2;
  const max = Math.max(1, ...items.map((it) => it.total));
  const xAt = (i: number) => PAD_X + (i * innerW) / (items.length - 1);
  const yAt = (v: number) => PAD_Y + innerH - (v / max) * innerH;
  const toPoints = (get: (it: PageCounter) => number) =>
    items.map((it, i) => `${xAt(i).toFixed(1)},${yAt(get(it)).toFixed(1)}`).join(' ');
  const bwPoints = toPoints((it) => it.totalBw ?? it.total);
  const colorPoints = toPoints((it) => it.totalColor ?? 0);

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="กราฟประวัติเลขหน้า"
        className="w-full"
        data-testid="page-history-chart"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <line
            key={f}
            x1={PAD_X}
            x2={W - PAD_X}
            y1={PAD_Y + f * innerH}
            y2={PAD_Y + f * innerH}
            stroke="#e5e7eb"
            strokeDasharray="3 3"
            strokeWidth={1}
          />
        ))}
        <polyline points={bwPoints} fill="none" stroke="#2563eb" strokeWidth={2} />
        <polyline points={colorPoints} fill="none" stroke="#f59e0b" strokeWidth={2} />
      </svg>
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-[#2563eb]" />
          ขาวดำ
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-[#f59e0b]" />
          สี
        </span>
        <span className="ml-auto">สูงสุด {max.toLocaleString('th-TH')} หน้า</span>
      </div>
    </div>
  );
}

/** การ์ดประวัติจำนวนหน้า + กราฟ + ฟอร์มกรอก/แก้/ลบ (Phase 2.4 / 2.5) */
export function PageCounterPanel({ assetId }: { assetId: number }) {
  const { user } = useSession();
  const canRecord = has(user, 'maintenance:complete');
  const canManage = isAdmin(user);

  const { data, error, isLoading, mutate } = usePageHistory(assetId);
  const items = data ?? [];
  const latest = items.length ? items[items.length - 1] : null;

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<PageCounter | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PageCounterFormValues, unknown, PageCounterInput>({
    resolver: zodResolver(pageCounterSchema),
    defaultValues: EMPTY_PAGE_COUNTER_FORM,
  });

  function startCreate() {
    setEditing(null);
    reset(EMPTY_PAGE_COUNTER_FORM);
    setOpen(true);
  }

  function startEdit(counter: PageCounter) {
    setEditing(counter);
    reset({
      total: counter.total,
      totalBw: counter.totalBw ?? '',
      totalColor: counter.totalColor ?? '',
      recordedAt: counter.recordedAt ? counter.recordedAt.slice(0, 10) : '',
    });
    setOpen(true);
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setEditing(null);
    setOpen(nextOpen);
  }

  async function handleSave(values: PageCounterInput) {
    // Forward entries cannot drop below the latest reading (skip for backdated).
    if (!editing && latest) {
      const backdated = !!values.recordedAt && values.recordedAt < localDateString();
      if (!backdated) {
        const prevBw = latest.totalBw ?? latest.total;
        const prevColor = latest.totalColor ?? 0;
        if (values.total < latest.total) {
          setError('total', {
            message: `ต้องไม่น้อยกว่าครั้งล่าสุด (${latest.total.toLocaleString('th-TH')})`,
          });
          return;
        }
        if (values.totalBw !== undefined && values.totalBw < prevBw) {
          setError('totalBw', {
            message: `ต้องไม่น้อยกว่าครั้งล่าสุด (${prevBw.toLocaleString('th-TH')})`,
          });
          return;
        }
        if (values.totalColor !== undefined && values.totalColor < prevColor) {
          setError('totalColor', {
            message: `ต้องไม่น้อยกว่าครั้งล่าสุด (${prevColor.toLocaleString('th-TH')})`,
          });
          return;
        }
      }
    }

    try {
      if (editing) {
        await updatePageCounter(assetId, editing.id, values);
        toast.success('บันทึกการแก้ไขเลขหน้าสำเร็จ');
      } else {
        await createPageCounter(assetId, values);
        toast.success('บันทึกเลขหน้าสำเร็จ');
      }
      setOpen(false);
      setEditing(null);
      reset(EMPTY_PAGE_COUNTER_FORM);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'บันทึกเลขหน้าไม่สำเร็จ');
    }
  }

  async function handleDelete(counter: PageCounter) {
    try {
      await deletePageCounter(assetId, counter.id);
      toast.success('ลบเลขหน้าสำเร็จ');
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ลบเลขหน้าไม่สำเร็จ');
    }
  }

  const rows = [...items].reverse();

  return (
    <Card data-testid="page-counter-panel">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>ประวัติจำนวนหน้า</CardTitle>
        {canRecord ? (
          <Button size="sm" data-testid="page-counter-add-button" onClick={startCreate}>
            <Plus />
            บันทึกเลขหน้า
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <LoadingState className="min-h-[120px]" label="กำลังโหลดประวัติจำนวนหน้า..." />
        ) : error ? (
          <ErrorState
            className="min-h-[120px]"
            title="โหลดประวัติจำนวนหน้าไม่สำเร็จ"
            description={error instanceof Error ? error.message : undefined}
          />
        ) : items.length === 0 ? (
          <EmptyState className="min-h-[120px]" title="ยังไม่มีข้อมูลจำนวนหน้า" />
        ) : (
          <>
            <PageHistoryChart items={items} />

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">วันที่บันทึก</th>
                    <th className="py-2 pr-3 text-right font-medium">รวม</th>
                    <th className="py-2 pr-3 text-right font-medium">ขาวดำ</th>
                    <th className="py-2 pr-3 text-right font-medium">สี</th>
                    <th className="py-2 pr-3 font-medium">ที่มา</th>
                    {canManage ? <th className="py-2 font-medium" /> : null}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((counter) => (
                    <tr
                      key={counter.id}
                      data-testid="page-counter-row"
                      className="border-b border-border last:border-0"
                    >
                      <td className="py-2 pr-3">{formatDate(counter.recordedAt)}</td>
                      <td className="py-2 pr-3 text-right font-medium">
                        {counter.total.toLocaleString('th-TH')}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {(counter.totalBw ?? counter.total).toLocaleString('th-TH')}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {(counter.totalColor ?? 0).toLocaleString('th-TH')}
                      </td>
                      <td className="py-2 pr-3 text-muted-foreground">
                        {SOURCE_LABELS[counter.source] ?? counter.source}
                      </td>
                      {canManage ? (
                        <td className="py-2">
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              data-testid="page-counter-edit-button"
                              onClick={() => startEdit(counter)}
                            >
                              <Pencil />
                              <span className="hidden sm:inline">แก้ไข</span>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              data-testid="page-counter-delete-button"
                              onClick={() => void handleDelete(counter)}
                            >
                              <Trash2 />
                              <span className="hidden sm:inline">ลบ</span>
                            </Button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'แก้ไขเลขหน้า' : 'บันทึกเลขหน้า'}</DialogTitle>
            <DialogDescription>
              {editing
                ? 'แก้ไขรายการเลขหน้าเดิม (บันทึก audit log)'
                : 'กรอกเลขหน้าจากเครื่องพิมพ์'}
            </DialogDescription>
          </DialogHeader>

          <form
            data-testid="page-counter-form"
            className="space-y-4"
            noValidate
            onSubmit={handleSubmit(handleSave)}
          >
            <div className="space-y-1.5">
              <Label htmlFor="page-counter-total">จำนวนหน้ารวม *</Label>
              <Input
                id="page-counter-total"
                type="number"
                min={0}
                aria-invalid={errors.total ? 'true' : undefined}
                {...register('total')}
              />
              <FieldError message={errors.total?.message} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="page-counter-bw">จำนวนขาวดำ</Label>
                <Input
                  id="page-counter-bw"
                  type="number"
                  min={0}
                  aria-invalid={errors.totalBw ? 'true' : undefined}
                  {...register('totalBw')}
                />
                <FieldError message={errors.totalBw?.message} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="page-counter-color">จำนวนสี</Label>
                <Input
                  id="page-counter-color"
                  type="number"
                  min={0}
                  aria-invalid={errors.totalColor ? 'true' : undefined}
                  {...register('totalColor')}
                />
                <FieldError message={errors.totalColor?.message} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="page-counter-recorded-at">วันที่บันทึก</Label>
              <Input
                id="page-counter-recorded-at"
                type="date"
                aria-invalid={errors.recordedAt ? 'true' : undefined}
                {...register('recordedAt')}
              />
              <p className="text-xs text-muted-foreground">
                เว้นว่าง = วันที่ปัจจุบัน · วันย้อนหลังต้องเป็นผู้ดูแลระบบเท่านั้น
              </p>
              <FieldError message={errors.recordedAt?.message} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                ยกเลิก
              </Button>
              <Button
                type="submit"
                data-testid="page-counter-form-submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'กำลังบันทึก...' : 'บันทึก'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
