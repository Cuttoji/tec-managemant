'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';

import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { addComponent, useMaintenanceComponents } from '@/hooks/useMaintenance';
import {
  componentSchema,
  type ComponentFormValues,
  type ComponentInput,
} from '@/lib/validators';

/** แผงรายการอะไหล่ + ฟอร์มเพิ่ม (permission: maintenance:edit) */
export function ComponentsPanel({
  maintenanceId,
  canEdit,
}: {
  maintenanceId: number | string;
  canEdit: boolean;
}) {
  const { data, error, isLoading, mutate } = useMaintenanceComponents(maintenanceId);
  const items = data?.items ?? [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ComponentFormValues, unknown, ComponentInput>({
    resolver: zodResolver(componentSchema),
    defaultValues: { part: '', quantity: '' },
  });

  async function handleAdd(values: ComponentInput) {
    try {
      await addComponent(maintenanceId, values);
      toast.success('เพิ่มอะไหล่สำเร็จ');
      reset({ part: '', quantity: '' });
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'เพิ่มอะไหล่ไม่สำเร็จ');
    }
  }

  return (
    <div className="space-y-4">
      <div data-testid="maintenance-component-list">
        {isLoading ? (
          <LoadingState className="min-h-[120px]" label="กำลังโหลดอะไหล่..." />
        ) : error ? (
          <ErrorState
            className="min-h-[120px]"
            title="โหลดรายการอะไหล่ไม่สำเร็จ"
            description={error instanceof Error ? error.message : undefined}
          />
        ) : items.length === 0 ? (
          <EmptyState className="min-h-[120px]" title="ยังไม่มีรายการอะไหล่" />
        ) : (
          <ul className="divide-y divide-border">
            {items.map((component) => (
              <li
                key={component.id}
                className="flex items-center justify-between py-2 text-sm"
              >
                <span>{component.part}</span>
                <span className="font-medium">{component.quantity} ชิ้น</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {canEdit ? (
        <form
          data-testid="maintenance-component-form"
          className="flex flex-wrap items-start gap-3"
          noValidate
          onSubmit={handleSubmit(handleAdd)}
        >
          <div className="min-w-[200px] flex-1 space-y-1.5">
            <Label htmlFor="component-part">อะไหล่</Label>
            <Input id="component-part" {...register('part')} />
            {errors.part?.message ? (
              <p className="text-sm text-destructive" role="alert">
                {errors.part.message}
              </p>
            ) : null}
          </div>
          <div className="w-28 space-y-1.5">
            <Label htmlFor="component-quantity">จำนวน</Label>
            <Input id="component-quantity" type="number" min={1} {...register('quantity')} />
            {errors.quantity?.message ? (
              <p className="text-sm text-destructive" role="alert">
                {errors.quantity.message}
              </p>
            ) : null}
          </div>
          <Button
            type="submit"
            data-testid="maintenance-component-add"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'กำลังเพิ่ม...' : 'เพิ่ม'}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
