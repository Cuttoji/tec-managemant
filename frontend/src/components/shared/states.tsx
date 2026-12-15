import { AlertCircle, Loader2 } from 'lucide-react';

import { cn } from '@/lib/utils';

/** สถานะกำลังโหลด */
export function LoadingState({
  label = 'กำลังโหลดข้อมูล...',
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      data-testid="loading-state"
      className={cn(
        'flex min-h-[40vh] flex-col items-center justify-center gap-2 text-muted-foreground',
        className,
      )}
    >
      <Loader2 className="h-6 w-6 animate-spin" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

/** สถานะผิดพลาด */
export function ErrorState({
  title = 'เกิดข้อผิดพลาด',
  description,
  className,
}: {
  title?: string;
  description?: string;
  className?: string;
}) {
  return (
    <div
      data-testid="error-state"
      className={cn(
        'flex min-h-[40vh] flex-col items-center justify-center gap-2 text-center text-muted-foreground',
        className,
      )}
    >
      <AlertCircle className="h-6 w-6 text-destructive" />
      <p className="font-medium text-foreground">{title}</p>
      {description ? <p className="text-sm">{description}</p> : null}
    </div>
  );
}

/** สถานะไม่มีข้อมูล */
export function EmptyState({
  title = 'ยังไม่มีข้อมูล',
  description,
  className,
}: {
  title?: string;
  description?: string;
  className?: string;
}) {
  return (
    <div
      data-testid="empty-state"
      className={cn(
        'flex min-h-[40vh] flex-col items-center justify-center gap-2 text-center text-muted-foreground',
        className,
      )}
    >
      <p className="font-medium text-foreground">{title}</p>
      {description ? <p className="text-sm">{description}</p> : null}
    </div>
  );
}
