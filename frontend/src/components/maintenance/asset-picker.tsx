'use client';

import * as React from 'react';
import { Search } from 'lucide-react';

import { Input } from '@/components/ui/input';
import { useAssets } from '@/hooks/useAssets';
import type { Asset } from '@/lib/types';
import { cn } from '@/lib/utils';

function assetLabel(asset: Asset): string {
  const tag = asset.assetTag ?? `#${asset.id}`;
  return asset.model ? `${tag} — ${asset.model}` : tag;
}

/**
 * ช่องเลือกครุภัณฑ์แบบค้นหาได้ (ใช้ useAssets({ q }))
 * ใช้ร่วมกันในฟอร์มเปิดงานซ่อม, ปิดงาน (เครื่องยืม) และแก้ไขรายละเอียด
 */
export function AssetPicker({
  value,
  onChange,
  defaultLabel,
  testId,
  inputId = 'asset-picker-search',
}: {
  value: number | '';
  onChange: (assetId: number | '', label?: string) => void;
  /** ป้ายที่แสดงเมื่อ value ถูกตั้งไว้จากภายนอก (เช่น ตอนแก้ไข) */
  defaultLabel?: string;
  testId?: string;
  inputId?: string;
}) {
  const [q, setQ] = React.useState('');
  const { data, isLoading, error } = useAssets({
    q: q.trim() || undefined,
    limit: 8,
  });

  const items = data?.items ?? [];
  const selectedFromList = items.find((asset) => asset.id === value);
  const selectedLabel = selectedFromList
    ? assetLabel(selectedFromList)
    : value !== ''
      ? (defaultLabel ?? `#${value}`)
      : '';

  return (
    <div data-testid={testId} className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={inputId}
          className="pl-8"
          placeholder="ค้นหารหัส / Serial / รุ่น"
          value={q}
          onChange={(event) => setQ(event.target.value)}
        />
      </div>

      {value !== '' ? (
        <p className="text-sm text-muted-foreground">
          เลือกแล้ว: <span className="font-medium text-foreground">{selectedLabel}</span>
        </p>
      ) : null}

      <div className="max-h-40 overflow-y-auto rounded-md border border-border">
        {isLoading ? (
          <p className="p-2 text-sm text-muted-foreground">กำลังค้นหา...</p>
        ) : error ? (
          <p className="p-2 text-sm text-destructive">ค้นหาครุภัณฑ์ไม่สำเร็จ</p>
        ) : items.length === 0 ? (
          <p className="p-2 text-sm text-muted-foreground">ไม่พบครุภัณฑ์</p>
        ) : (
          items.map((asset) => (
            <button
              type="button"
              key={asset.id}
              data-testid="asset-picker-option"
              onClick={() => onChange(asset.id, assetLabel(asset))}
              className={cn(
                'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-muted',
                asset.id === value && 'bg-muted',
              )}
            >
              <span className="truncate">{assetLabel(asset)}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {asset.serialNumber ?? ''}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
