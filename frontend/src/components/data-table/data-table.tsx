'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';

export interface DataTableColumn<T> {
  /** คีย์ระบุคอลัมน์ (ไม่ซ้ำกัน) */
  key: string;
  header: React.ReactNode;
  /** ตัว render เซลล์ — ถ้าไม่ระบุจะว่าง */
  render: (row: T) => React.ReactNode;
  headerClassName?: string;
  cellClassName?: string;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowId: (row: T, index: number) => React.Key;
  testId?: string;
  rowTestId?: string;
  onRowClick?: (row: T) => void;
  className?: string;
}

/**
 * ตาราง presentational กลาง (generic) — ใช้ร่วมกันได้หลายหน้า
 * สถานะ loading/error/empty ให้ผู้เรียกจัดการเอง
 */
export function DataTable<T>({
  columns,
  rows,
  getRowId,
  testId,
  rowTestId,
  onRowClick,
  className,
}: DataTableProps<T>) {
  return (
    <div
      className={cn(
        'w-full overflow-x-auto rounded-md border border-border',
        className,
      )}
    >
      <table data-testid={testId} className="w-full caption-bottom text-sm">
        <thead>
          <tr className="border-b border-border">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  'h-10 px-2 text-left align-middle font-medium text-muted-foreground sm:px-3',
                  column.headerClassName,
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={getRowId(row, index)}
              data-testid={rowTestId}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn(
                'border-b border-border transition-colors last:border-0 hover:bg-muted/50',
                onRowClick && 'cursor-pointer',
              )}
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn('px-2 py-2 align-middle sm:px-3', column.cellClassName)}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
