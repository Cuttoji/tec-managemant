import { describe, it, expect, vi } from 'vitest';
import * as React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  MaintenanceFilters,
  DEFAULT_MAINTENANCE_FILTERS,
  type MaintenanceFilterValues,
} from '@/components/maintenance/maintenance-filters';

/**
 * wrapper ที่ควบคุม state จริง เพื่อให้ select/input ทำงานแบบ controlled
 * พร้อมส่งต่อ patch ที่เปลี่ยนไปยัง spy สำหรับยืนยันค่า
 */
function ControlledFilters({
  initial = DEFAULT_MAINTENANCE_FILTERS,
  onChange,
}: {
  initial?: MaintenanceFilterValues;
  onChange: (patch: Partial<MaintenanceFilterValues>) => void;
}) {
  const [value, setValue] = React.useState<MaintenanceFilterValues>(initial);
  return (
    <MaintenanceFilters
      value={value}
      onChange={(patch) => {
        onChange(patch);
        setValue((prev) => ({ ...prev, ...patch }));
      }}
    />
  );
}

describe('MaintenanceFilters', () => {
  it('แสดงคอนโทรลครบทุกตัวตามสัญญา', () => {
    render(
      <MaintenanceFilters value={DEFAULT_MAINTENANCE_FILTERS} onChange={vi.fn()} />,
    );

    expect(screen.getByTestId('maintenance-filters')).toBeInTheDocument();
    expect(screen.getByTestId('maintenance-status-filter')).toBeInTheDocument();
    expect(screen.getByTestId('maintenance-date-from')).toBeInTheDocument();
    expect(screen.getByTestId('maintenance-date-to')).toBeInTheDocument();
  });

  it('ผูก label ภาษาไทยเข้ากับคอนโทรลแต่ละตัว', () => {
    render(
      <MaintenanceFilters value={DEFAULT_MAINTENANCE_FILTERS} onChange={vi.fn()} />,
    );

    expect(screen.getByLabelText('สถานะ')).toBe(
      screen.getByTestId('maintenance-status-filter'),
    );
    expect(screen.getByLabelText('ตั้งแต่วันที่')).toBe(
      screen.getByTestId('maintenance-date-from'),
    );
    expect(screen.getByLabelText('ถึงวันที่')).toBe(
      screen.getByTestId('maintenance-date-to'),
    );
    expect(screen.getByTestId('maintenance-date-from')).toHaveAttribute(
      'type',
      'date',
    );
    expect(screen.getByTestId('maintenance-date-to')).toHaveAttribute(
      'type',
      'date',
    );
  });

  it('select สถานะมี "ทั้งหมด" + 4 สถานะตามลำดับ', () => {
    render(
      <MaintenanceFilters value={DEFAULT_MAINTENANCE_FILTERS} onChange={vi.fn()} />,
    );

    const options = within(
      screen.getByTestId('maintenance-status-filter'),
    ).getAllByRole('option');
    expect(options).toHaveLength(5);
    expect(options.map((o) => (o as HTMLOptionElement).value)).toEqual([
      '',
      'OPEN',
      'IN_PROGRESS',
      'COMPLETED',
      'REVIEWED',
    ]);
    expect(screen.getByRole('option', { name: 'ทั้งหมด' })).toHaveValue('');
    expect(screen.getByRole('option', { name: 'ปิดงานแล้ว' })).toHaveValue(
      'COMPLETED',
    );
  });

  it('เลือกสถานะแล้วเรียก onChange ด้วย { status }', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ControlledFilters onChange={onChange} />);

    await user.selectOptions(
      screen.getByTestId('maintenance-status-filter'),
      'IN_PROGRESS',
    );

    expect(onChange).toHaveBeenLastCalledWith({ status: 'IN_PROGRESS' });
    expect(screen.getByTestId('maintenance-status-filter')).toHaveValue(
      'IN_PROGRESS',
    );
  });

  it('เปลี่ยนวันที่เริ่มต้นแล้วเรียก onChange ด้วย { dateFrom }', () => {
    const onChange = vi.fn();
    render(<ControlledFilters onChange={onChange} />);

    fireEvent.change(screen.getByTestId('maintenance-date-from'), {
      target: { value: '2026-01-01' },
    });

    expect(onChange).toHaveBeenLastCalledWith({ dateFrom: '2026-01-01' });
    expect(screen.getByTestId('maintenance-date-from')).toHaveValue(
      '2026-01-01',
    );
  });

  it('เปลี่ยนวันที่สิ้นสุดแล้วเรียก onChange ด้วย { dateTo }', () => {
    const onChange = vi.fn();
    render(<ControlledFilters onChange={onChange} />);

    fireEvent.change(screen.getByTestId('maintenance-date-to'), {
      target: { value: '2026-12-31' },
    });

    expect(onChange).toHaveBeenLastCalledWith({ dateTo: '2026-12-31' });
    expect(screen.getByTestId('maintenance-date-to')).toHaveValue('2026-12-31');
  });

  it('แสดงค่าตาม value prop ที่ส่งเข้ามา (controlled)', () => {
    render(
      <MaintenanceFilters
        value={{ status: 'REVIEWED', dateFrom: '2026-01-01', dateTo: '2026-02-01' }}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByTestId('maintenance-status-filter')).toHaveValue(
      'REVIEWED',
    );
    expect(screen.getByTestId('maintenance-date-from')).toHaveValue(
      '2026-01-01',
    );
    expect(screen.getByTestId('maintenance-date-to')).toHaveValue('2026-02-01');
  });
});

describe('DEFAULT_MAINTENANCE_FILTERS', () => {
  it('มีค่าเริ่มต้นว่างครบทุกฟิลด์', () => {
    expect(DEFAULT_MAINTENANCE_FILTERS).toEqual({
      status: '',
      dateFrom: '',
      dateTo: '',
    });
  });
});
