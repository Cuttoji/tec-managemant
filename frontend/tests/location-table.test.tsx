/* eslint-disable @next/next/no-img-element -- mock ของ next/image เรนเดอร์เป็น <img> ใน jsdom */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { LocationTable } from '@/components/locations/location-table';
import type { LocationWithCount } from '@/lib/types';

// MapImageCell ใช้ next/image — mock เพื่อให้เรนเดอร์เป็น <img> ธรรมดาใน jsdom
vi.mock('next/image', () => ({
  default: ({
    src,
    alt,
    unoptimized,
    width,
    height,
    ...rest
  }: Record<string, unknown>) => <img src={src as string} alt={alt as string} {...rest} />,
}));

function makeLocation(
  overrides: Partial<LocationWithCount> = {},
): LocationWithCount {
  return {
    id: 1,
    name: 'สำนักงานใหญ่',
    building: 'อาคาร A',
    floor: '3',
    mapImageUrl: null,
    customerId: null,
    _count: { assets: 5 },
    ...overrides,
  };
}

const handlers = {
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onUploadMap: vi.fn().mockResolvedValue(undefined),
  onDeleteMap: vi.fn().mockResolvedValue(undefined),
};

function renderTable(
  props: Partial<React.ComponentProps<typeof LocationTable>> = {},
) {
  return render(
    <LocationTable
      locations={[makeLocation()]}
      canManage={false}
      canDelete={false}
      {...handlers}
      {...props}
    />,
  );
}

describe('LocationTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('แสดงหัวคอลัมน์ครบถ้วนตามสัญญา', () => {
    renderTable();

    for (const header of ['ชื่อ', 'อาคาร', 'ชั้น', 'จำนวนครุภัณฑ์', 'แผนที่']) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }
  });

  it('แสดงหนึ่งแถวต่อหนึ่งสถานที่จาก props พร้อมชื่อ', () => {
    renderTable({
      locations: [
        makeLocation({ id: 1, name: 'สำนักงานใหญ่', building: null }),
        makeLocation({ id: 2, name: 'สาขาย่อย', building: null }),
      ],
    });

    expect(screen.getAllByTestId('location-row')).toHaveLength(2);
    expect(screen.getByText('สำนักงานใหญ่')).toBeInTheDocument();
    expect(screen.getByText('สาขาย่อย')).toBeInTheDocument();
  });

  it('แสดงจำนวนครุภัณฑ์จาก _count.assets', () => {
    renderTable({ locations: [makeLocation({ _count: { assets: 7 } })] });

    expect(screen.getByText('7')).toBeInTheDocument();
  });

  it('แสดง "—" แทนอาคารและชั้นเมื่อไม่มีค่า', () => {
    renderTable({
      locations: [makeLocation({ building: null, floor: null })],
    });

    // building + floor ว่าง = 2 ขีด (ช่องอื่นมีค่า)
    expect(screen.getAllByText('—')).toHaveLength(2);
  });

  it('ไม่แสดงแถวใดเลยเมื่อ locations ว่าง แต่ยังคงหัวตาราง', () => {
    renderTable({ locations: [] });

    expect(screen.queryAllByTestId('location-row')).toHaveLength(0);
    expect(screen.getByText('ชื่อ')).toBeInTheDocument();
    expect(screen.getByTestId('location-table')).toBeInTheDocument();
  });

  it('ซ่อนปุ่มแก้ไข/ลบ เมื่อไม่มีสิทธิ์ (canManage/canDelete = false)', () => {
    renderTable({ canManage: false, canDelete: false });

    expect(screen.queryByTestId('location-edit-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('location-delete-button')).not.toBeInTheDocument();
  });

  it('แสดงปุ่มแก้ไขเมื่อ canManage และเรียก onEdit ด้วยสถานที่นั้น', async () => {
    const user = userEvent.setup();
    const location = makeLocation({ id: 42, name: 'อาคาร C' });
    renderTable({ locations: [location], canManage: true });

    await user.click(screen.getByTestId('location-edit-button'));

    expect(handlers.onEdit).toHaveBeenCalledWith(location);
    expect(screen.queryByTestId('location-delete-button')).not.toBeInTheDocument();
  });

  it('แสดงปุ่มลบเมื่อ canDelete และเรียก onDelete ด้วยสถานที่นั้น', async () => {
    const user = userEvent.setup();
    const location = makeLocation({ id: 9 });
    renderTable({ locations: [location], canDelete: true });

    await user.click(screen.getByTestId('location-delete-button'));

    expect(handlers.onDelete).toHaveBeenCalledWith(location);
    expect(screen.queryByTestId('location-edit-button')).not.toBeInTheDocument();
  });

  it('ซ่อนปุ่มอัปโหลดแผนที่เมื่อไม่มีสิทธิ์ manage', () => {
    renderTable({ canManage: false });

    expect(screen.queryByTitle('อัปโหลดแผนที่')).not.toBeInTheDocument();
  });

  it('แสดงปุ่มอัปโหลดแผนที่เมื่อ canManage แต่ยังไม่มีรูป (ไม่มีปุ่มลบแผนที่)', () => {
    renderTable({ canManage: true, locations: [makeLocation({ mapImageUrl: null })] });

    expect(screen.getByTitle('อัปโหลดแผนที่')).toBeInTheDocument();
    expect(
      screen.queryByTestId('location-map-delete-button'),
    ).not.toBeInTheDocument();
  });

  it('แสดง thumbnail และปุ่มลบแผนที่เมื่อมีรูปและ canManage', () => {
    renderTable({
      canManage: true,
      locations: [makeLocation({ mapImageUrl: 'https://example.com/map.png' })],
    });

    expect(screen.getByTestId('location-map-image')).toBeInTheDocument();
    expect(screen.getByTestId('location-map-delete-button')).toBeInTheDocument();
  });
});
