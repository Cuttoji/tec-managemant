'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';

import { DataTable, type DataTableColumn } from '@/components/data-table/data-table';
import type { Asset, AssetType } from '@/lib/types';

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  PRINTER: 'เครื่องพิมพ์',
  COMPUTER: 'คอมพิวเตอร์',
  SCANNER: 'เครื่องสแกน',
  OTHER: 'อื่น ๆ',
};

export const ASSET_TYPE_OPTIONS: { value: AssetType; label: string }[] = (
  Object.keys(ASSET_TYPE_LABELS) as AssetType[]
).map((value) => ({ value, label: ASSET_TYPE_LABELS[value] }));

function StatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={
        active
          ? 'inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-foreground'
          : 'inline-flex rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground'
      }
    >
      {active ? 'ใช้งาน' : 'ไม่ใช้งาน'}
    </span>
  );
}

function ReviewBadge() {
  return (
    <span className="inline-flex rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
      รอตรวจสอบ
    </span>
  );
}

export function AssetTable({ assets }: { assets: Asset[] }) {
  const router = useRouter();

  const columns: DataTableColumn<Asset>[] = [
    {
      key: 'assetTag',
      header: 'รหัสครุภัณฑ์',
      render: (asset) => (
        <span className="font-medium">{asset.assetTag ?? '—'}</span>
      ),
    },
    {
      key: 'type',
      header: 'ประเภท',
      render: (asset) => ASSET_TYPE_LABELS[asset.type] ?? asset.type,
    },
    {
      key: 'model',
      header: 'รุ่น',
      render: (asset) => asset.model ?? '—',
    },
    {
      key: 'serialNumber',
      header: 'Serial',
      render: (asset) => asset.serialNumber ?? '—',
    },
    {
      key: 'location',
      header: 'ที่ตั้ง',
      render: (asset) => asset.location?.name ?? '—',
    },
    {
      key: 'isActive',
      header: 'สถานะ',
      render: (asset) => <StatusBadge active={asset.isActive} />,
    },
    {
      key: 'needsReview',
      header: 'ตรวจสอบ',
      render: (asset) => (asset.needsReview ? <ReviewBadge /> : '—'),
    },
  ];

  return (
    <DataTable<Asset>
      testId="asset-table"
      rowTestId="asset-row"
      columns={columns}
      rows={assets}
      getRowId={(asset) => asset.id}
      onRowClick={(asset) => router.push(`/assets/${asset.id}`)}
    />
  );
}
