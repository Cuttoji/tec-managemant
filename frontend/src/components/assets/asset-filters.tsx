'use client';

import * as React from 'react';
import { Search } from 'lucide-react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ASSET_TYPE_OPTIONS } from '@/components/assets/asset-table';
import type { AssetType, Location } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface AssetFilterValues {
  q: string;
  type: '' | AssetType;
  locationId: string;
  status: '' | 'true' | 'false';
  needsReview: boolean;
}

export const DEFAULT_ASSET_FILTERS: AssetFilterValues = {
  q: '',
  type: '',
  locationId: '',
  status: '',
  needsReview: false,
};

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

export function AssetFilters({
  value,
  onChange,
  locations = [],
}: {
  value: AssetFilterValues;
  onChange: (patch: Partial<AssetFilterValues>) => void;
  locations?: Location[];
}) {
  return (
    <div
      data-testid="asset-filters"
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
    >
      <div className="space-y-1.5">
        <Label htmlFor="asset-search">ค้นหา</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="asset-search"
            data-testid="asset-search"
            className="pl-8"
            placeholder="รหัส / Serial / รุ่น"
            value={value.q}
            onChange={(event) => onChange({ q: event.target.value })}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="asset-type-filter">ประเภท</Label>
        <select
          id="asset-type-filter"
          data-testid="asset-type-filter"
          className={cn(selectClassName)}
          value={value.type}
          onChange={(event) =>
            onChange({ type: event.target.value as AssetFilterValues['type'] })
          }
        >
          <option value="">ทั้งหมด</option>
          {ASSET_TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="asset-location-filter">ที่ตั้ง</Label>
        <select
          id="asset-location-filter"
          data-testid="asset-location-filter"
          className={cn(selectClassName)}
          value={value.locationId}
          onChange={(event) => onChange({ locationId: event.target.value })}
        >
          <option value="">ทั้งหมด</option>
          {locations.map((location) => (
            <option key={location.id} value={String(location.id)}>
              {location.name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="asset-status-filter">สถานะ</Label>
        <select
          id="asset-status-filter"
          data-testid="asset-status-filter"
          className={cn(selectClassName)}
          value={value.status}
          onChange={(event) =>
            onChange({
              status: event.target.value as AssetFilterValues['status'],
            })
          }
        >
          <option value="">ทั้งหมด</option>
          <option value="true">ใช้งาน</option>
          <option value="false">ไม่ใช้งาน</option>
        </select>
      </div>

      <div className="flex items-end">
        <label
          htmlFor="asset-needsreview-filter"
          className="flex h-9 cursor-pointer items-center gap-2 text-sm"
        >
          <input
            id="asset-needsreview-filter"
            data-testid="asset-needsreview-filter"
            type="checkbox"
            className="h-4 w-4 rounded border-input accent-primary"
            checked={value.needsReview}
            onChange={(event) => onChange({ needsReview: event.target.checked })}
          />
          รอตรวจสอบ
        </label>
      </div>
    </div>
  );
}
