'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { textareaClassName } from '@/components/maintenance/maintenance-form';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  maintenanceReviewSchema,
  type MaintenanceReviewInput,
  type MaintenanceReviewValues,
} from '@/lib/validators';
import { cn } from '@/lib/utils';

/** ฟอร์มตรวจสอบ/อนุมัติงาน (POST /api/maintenance/[id]/review) — ADMIN */
export function ReviewForm({
  approved,
  onSubmit,
  onCancel,
}: {
  approved: boolean;
  onSubmit: (values: MaintenanceReviewInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<MaintenanceReviewValues, unknown, MaintenanceReviewInput>({
    resolver: zodResolver(maintenanceReviewSchema),
    defaultValues: { approved, reviewNotes: '' },
  });

  return (
    <form
      data-testid="maintenance-review-form"
      className={cn('space-y-4')}
      noValidate
      onSubmit={handleSubmit((values) =>
        onSubmit({ approved, reviewNotes: values.reviewNotes }),
      )}
    >
      <div className="space-y-1.5">
        <Label htmlFor="maintenance-review-notes">บันทึกการตรวจสอบ</Label>
        <textarea
          id="maintenance-review-notes"
          rows={3}
          className={cn(textareaClassName)}
          placeholder={approved ? 'รายละเอียดการอนุมัติ (ไม่บังคับ)' : 'เหตุผลที่ตีกลับ'}
          {...register('reviewNotes')}
        />
        {errors.reviewNotes?.message ? (
          <p className="text-sm text-destructive" role="alert">
            {errors.reviewNotes.message}
          </p>
        ) : null}
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button
          type="submit"
          variant={approved ? 'default' : 'destructive'}
          disabled={isSubmitting}
        >
          {isSubmitting ? 'กำลังบันทึก...' : approved ? 'ยืนยันอนุมัติ' : 'ยืนยันตีกลับ'}
        </Button>
      </div>
    </form>
  );
}
