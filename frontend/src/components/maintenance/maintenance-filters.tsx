'use client';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MAINTENANCE_STATUS_OPTIONS } from '@/components/maintenance/maintenance-table';
import type { MaintenanceStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface MaintenanceFilterValues {
  status: '' | MaintenanceStatus;
  dateFrom: string;
  dateTo: string;
}

export const DEFAULT_MAINTENANCE_FILTERS: MaintenanceFilterValues = {
  status: '',
  dateFrom: '',
  dateTo: '',
};

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

export function MaintenanceFilters({
  value,
  onChange,
}: {
  value: MaintenanceFilterValues;
  onChange: (patch: Partial<MaintenanceFilterValues>) => void;
}) {
  return (
    <div
      data-testid="maintenance-filters"
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
    >
      <div className="space-y-1.5">
        <Label htmlFor="maintenance-status-filter">สถานะ</Label>
        <select
          id="maintenance-status-filter"
          data-testid="maintenance-status-filter"
          className={cn(selectClassName)}
          value={value.status}
          onChange={(event) =>
            onChange({
              status: event.target.value as MaintenanceFilterValues['status'],
            })
          }
        >
          <option value="">ทั้งหมด</option>
          {MAINTENANCE_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="maintenance-date-from">ตั้งแต่วันที่</Label>
        <Input
          id="maintenance-date-from"
          data-testid="maintenance-date-from"
          type="date"
          value={value.dateFrom}
          onChange={(event) => onChange({ dateFrom: event.target.value })}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="maintenance-date-to">ถึงวันที่</Label>
        <Input
          id="maintenance-date-to"
          data-testid="maintenance-date-to"
          type="date"
          value={value.dateTo}
          onChange={(event) => onChange({ dateTo: event.target.value })}
        />
      </div>
    </div>
  );
}
