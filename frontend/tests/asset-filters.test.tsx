import { describe, it, expect, vi } from 'vitest';
import * as React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  AssetFilters,
  DEFAULT_ASSET_FILTERS,
  type AssetFilterValues,
} from '@/components/assets/asset-filters';
import type { Location } from '@/lib/types';

const locations: Location[] = [
  { id: 10, name: 'อาคาร A', building: null, floor: null, mapImageUrl: null, customerId: null },
  { id: 20, name: 'อาคาร B', building: null, floor: null, mapImageUrl: null, customerId: null },
];

/**
 * wrapper ที่ควบคุม state จริง เพื่อให้ input/select ทำงานแบบ controlled ได้ตามปกติ
 * พร้อมส่งต่อ patch ที่เปลี่ยนไปยัง spy สำหรับยืนยันค่า
 */
function ControlledFilters({
  initial = DEFAULT_ASSET_FILTERS,
  locs = [],
  onChange,
}: {
  initial?: AssetFilterValues;
  locs?: Location[];
  onChange: (patch: Partial<AssetFilterValues>) => void;
}) {
  const [value, setValue] = React.useState<AssetFilterValues>(initial);
  return (
    <AssetFilters
      value={value}
      locations={locs}
      onChange={(patch) => {
        onChange(patch);
        setValue((prev) => ({ ...prev, ...patch }));
      }}
    />
  );
}

describe('AssetFilters', () => {
  it('แสดงคอนโทรลครบทุกตัวตามสัญญา', () => {
    render(<AssetFilters value={DEFAULT_ASSET_FILTERS} onChange={vi.fn()} />);

    expect(screen.getByTestId('asset-filters')).toBeInTheDocument();
    expect(screen.getByTestId('asset-search')).toBeInTheDocument();
    expect(screen.getByTestId('asset-type-filter')).toBeInTheDocument();
    expect(screen.getByTestId('asset-location-filter')).toBeInTheDocument();
    expect(screen.getByTestId('asset-status-filter')).toBeInTheDocument();
    expect(screen.getByTestId('asset-needsreview-filter')).toBeInTheDocument();
  });

  it('ช่องค้นหามี label ภาษาไทยและ placeholder ที่ถูกต้อง', () => {
    render(<AssetFilters value={DEFAULT_ASSET_FILTERS} onChange={vi.fn()} />);

    const search = screen.getByLabelText('ค้นหา');
    expect(search).toBe(screen.getByTestId('asset-search'));
    expect(search).toHaveAttribute('placeholder', 'รหัส / Serial / รุ่น');
  });

  it('select ประเภทมีตัวเลือก "ทั้งหมด" + 4 ประเภท', () => {
    render(<AssetFilters value={DEFAULT_ASSET_FILTERS} onChange={vi.fn()} />);

    const options = within(screen.getByTestId('asset-type-filter')).getAllByRole(
      'option',
    );
    expect(options).toHaveLength(5);
    expect(options.map((o) => (o as HTMLOptionElement).value)).toEqual([
      '',
      'PRINTER',
      'COMPUTER',
      'SCANNER',
      'OTHER',
    ]);
    expect(screen.getByRole('option', { name: 'เครื่องพิมพ์' })).toHaveValue(
      'PRINTER',
    );
  });

  it('select ที่ตั้งแสดงรายการ location ที่ส่งเข้ามา + "ทั้งหมด"', () => {
    render(
      <AssetFilters
        value={DEFAULT_ASSET_FILTERS}
        onChange={vi.fn()}
        locations={locations}
      />,
    );

    const select = screen.getByTestId('asset-location-filter');
    const options = within(select).getAllByRole('option');
    expect(options).toHaveLength(3);
    expect(screen.getByRole('option', { name: 'อาคาร A' })).toHaveValue('10');
    expect(screen.getByRole('option', { name: 'อาคาร B' })).toHaveValue('20');
  });

  it('select ที่ตั้งมีแค่ "ทั้งหมด" เมื่อไม่มี location', () => {
    render(<AssetFilters value={DEFAULT_ASSET_FILTERS} onChange={vi.fn()} />);

    const options = within(
      screen.getByTestId('asset-location-filter'),
    ).getAllByRole('option');
    expect(options).toHaveLength(1);
    expect((options[0] as HTMLOptionElement).value).toBe('');
  });

  it('select สถานะมี "ทั้งหมด" / ใช้งาน(true) / ไม่ใช้งาน(false)', () => {
    render(<AssetFilters value={DEFAULT_ASSET_FILTERS} onChange={vi.fn()} />);

    expect(screen.getByRole('option', { name: 'ใช้งาน' })).toHaveValue('true');
    expect(screen.getByRole('option', { name: 'ไม่ใช้งาน' })).toHaveValue(
      'false',
    );
  });

  it('พิมพ์ค้นหาแล้วเรียก onChange ด้วย { q }', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ControlledFilters onChange={onChange} />);

    await user.type(screen.getByTestId('asset-search'), 'printer');

    expect(onChange).toHaveBeenLastCalledWith({ q: 'printer' });
    expect(screen.getByTestId('asset-search')).toHaveValue('printer');
  });

  it('เลือกประเภทแล้วเรียก onChange ด้วย { type }', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ControlledFilters onChange={onChange} />);

    await user.selectOptions(screen.getByTestId('asset-type-filter'), 'SCANNER');

    expect(onChange).toHaveBeenLastCalledWith({ type: 'SCANNER' });
    expect(screen.getByTestId('asset-type-filter')).toHaveValue('SCANNER');
  });

  it('เลือกที่ตั้งแล้วเรียก onChange ด้วย { locationId }', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ControlledFilters locs={locations} onChange={onChange} />);

    await user.selectOptions(screen.getByTestId('asset-location-filter'), '20');

    expect(onChange).toHaveBeenLastCalledWith({ locationId: '20' });
    expect(screen.getByTestId('asset-location-filter')).toHaveValue('20');
  });

  it('เลือกสถานะแล้วเรียก onChange ด้วย { status } ทั้ง true และ false', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ControlledFilters onChange={onChange} />);

    await user.selectOptions(screen.getByTestId('asset-status-filter'), 'true');
    expect(onChange).toHaveBeenLastCalledWith({ status: 'true' });

    await user.selectOptions(
      screen.getByTestId('asset-status-filter'),
      'false',
    );
    expect(onChange).toHaveBeenLastCalledWith({ status: 'false' });
  });

  it('กด toggle "รอตรวจสอบ" แล้วเรียก onChange ด้วย { needsReview }', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ControlledFilters onChange={onChange} />);

    const toggle = screen.getByTestId('asset-needsreview-filter');
    await user.click(toggle);

    expect(onChange).toHaveBeenLastCalledWith({ needsReview: true });
    expect(toggle).toBeChecked();

    await user.click(toggle);
    expect(onChange).toHaveBeenLastCalledWith({ needsReview: false });
    expect(toggle).not.toBeChecked();
  });

  it('แสดงค่าตาม value prop ที่ส่งเข้ามา (controlled)', () => {
    render(
      <AssetFilters
        value={{
          q: 'abc',
          type: 'COMPUTER',
          locationId: '10',
          status: 'false',
          needsReview: true,
        }}
        locations={locations}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByTestId('asset-search')).toHaveValue('abc');
    expect(screen.getByTestId('asset-type-filter')).toHaveValue('COMPUTER');
    expect(screen.getByTestId('asset-location-filter')).toHaveValue('10');
    expect(screen.getByTestId('asset-status-filter')).toHaveValue('false');
    expect(screen.getByTestId('asset-needsreview-filter')).toBeChecked();
  });
});
