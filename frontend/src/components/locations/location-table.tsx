'use client';

import { Pencil, Trash2 } from 'lucide-react';

import { DataTable, type DataTableColumn } from '@/components/data-table/data-table';
import { MapImageCell } from '@/components/locations/map-image-cell';
import { Button } from '@/components/ui/button';
import type { LocationWithCount } from '@/lib/types';

export function LocationTable({
  locations,
  canManage,
  canDelete,
  onEdit,
  onDelete,
  onUploadMap,
  onDeleteMap,
}: {
  locations: LocationWithCount[];
  /** permission: location:manage */
  canManage: boolean;
  /** ADMIN เท่านั้น */
  canDelete: boolean;
  onEdit: (location: LocationWithCount) => void;
  onDelete: (location: LocationWithCount) => void;
  onUploadMap: (location: LocationWithCount, imageData: string) => Promise<void>;
  onDeleteMap: (location: LocationWithCount) => Promise<void>;
}) {
  const columns: DataTableColumn<LocationWithCount>[] = [
    {
      key: 'name',
      header: 'ชื่อ',
      render: (location) => <span className="font-medium">{location.name}</span>,
    },
    {
      key: 'building',
      header: 'อาคาร',
      render: (location) => location.building ?? '—',
    },
    {
      key: 'floor',
      header: 'ชั้น',
      render: (location) => location.floor ?? '—',
    },
    {
      key: 'assets',
      header: 'จำนวนครุภัณฑ์',
      render: (location) => location._count?.assets ?? 0,
    },
    {
      key: 'map',
      header: 'แผนที่',
      render: (location) => (
        <MapImageCell
          location={location}
          canManage={canManage}
          onUpload={(imageData) => onUploadMap(location, imageData)}
          onDelete={() => onDeleteMap(location)}
        />
      ),
    },
    {
      key: 'actions',
      header: '',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (location) => (
        <div className="flex justify-end gap-2">
          {canManage ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="location-edit-button"
              onClick={() => onEdit(location)}
            >
              <Pencil />
              <span className="hidden sm:inline">แก้ไข</span>
            </Button>
          ) : null}
          {canDelete ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="location-delete-button"
              onClick={() => onDelete(location)}
            >
              <Trash2 />
              <span className="hidden sm:inline">ลบ</span>
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <DataTable<LocationWithCount>
      testId="location-table"
      rowTestId="location-row"
      columns={columns}
      rows={locations}
      getRowId={(location) => location.id}
    />
  );
}
