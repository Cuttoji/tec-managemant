import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { StockBalancesTable } from '@/components/stock/stock-balances-table';
import { StockMovementsTable } from '@/components/stock/stock-movements-table';
import type { StockBalance, StockMovement } from '@/lib/types';

function makeBalance(overrides: Partial<StockBalance> = {}): StockBalance {
  return {
    id: 1,
    partId: 5,
    locationId: 1,
    qty: 12,
    updatedAt: '2026-12-19T00:00:00Z',
    part: { id: 5, code: 'P-001', name: 'ลูกกลิ้ง', kind: 'PART', unit: 'ชิ้น', minQty: 2 },
    location: { id: 1, name: 'คลังกลาง อาคาร 1', type: 'CENTRAL' },
    isLow: false,
    ...overrides,
  };
}

function makeMovement(overrides: Partial<StockMovement> = {}): StockMovement {
  return {
    id: 1,
    type: 'RECEIVE',
    partId: 5,
    locationId: 1,
    qty: 10,
    balanceAfter: 10,
    unitCost: '25.50',
    lotId: 3,
    maintenanceId: null,
    transferGroupId: null,
    reason: 'รับเข้าครั้งแรก',
    createdBy: 1,
    createdAt: '2026-12-19T03:00:00Z',
    part: { id: 5, code: 'P-001', name: 'ลูกกลิ้ง', kind: 'PART', unit: 'ชิ้น' },
    location: { id: 1, name: 'คลังกลาง', type: 'CENTRAL' },
    createdByUser: { id: 1, name: 'ผู้ดูแล', email: 'admin@example.com' },
    ...overrides,
  };
}

describe('StockBalancesTable', () => {
  it('แสดงหัวคอลัมน์และข้อมูลยอดคงเหลือตามสัญญา', () => {
    render(<StockBalancesTable balances={[makeBalance()]} />);

    for (const header of ['วัสดุ/อะไหล่', 'ประเภท', 'ที่เก็บ', 'คงเหลือ', 'สถานะ']) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }

    expect(screen.getByText('ลูกกลิ้ง')).toBeInTheDocument();
    expect(screen.getByText('คลังกลาง อาคาร 1')).toBeInTheDocument();
    expect(screen.getByTestId('stock-balance-row')).toBeInTheDocument();
  });

  it('แสดงสถานะ "ใกล้หมด" เมื่อ isLow = true', () => {
    render(<StockBalancesTable balances={[makeBalance({ qty: 1, isLow: true })]} />);

    expect(screen.getByText('ใกล้หมด')).toBeInTheDocument();
  });

  it('แสดงสถานะ "ปกติ" เมื่อ isLow = false', () => {
    render(<StockBalancesTable balances={[makeBalance({ isLow: false })]} />);

    expect(screen.getByText('ปกติ')).toBeInTheDocument();
  });
});

describe('StockMovementsTable', () => {
  it('แสดงหัวคอลัมน์ของสมุดเคลื่อนไหว', () => {
    render(<StockMovementsTable movements={[makeMovement()]} />);

    for (const header of ['วันที่', 'ประเภท', 'วัสดุ/อะไหล่', 'ที่เก็บ', 'เปลี่ยนแปลง', 'คงเหลือ', 'โดย', 'หมายเหตุ']) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }
  });

  it('แสดงเครื่องหมาย + สำหรับยอดเข้า', () => {
    render(<StockMovementsTable movements={[makeMovement({ qty: 10 })]} />);

    expect(screen.getByText('+10')).toBeInTheDocument();
    expect(screen.getByText('รับเข้า')).toBeInTheDocument();
  });

  it('แสดงเครื่องหมาย − (ค่าติดลบ) สำหรับยอดออก', () => {
    render(<StockMovementsTable movements={[makeMovement({ type: 'TRANSFER_OUT', qty: -4, balanceAfter: 6 })]} />);

    expect(screen.getByText('-4')).toBeInTheDocument();
    expect(screen.getByText('โอนออก')).toBeInTheDocument();
  });

  it('แสดงชื่อผู้ทำรายการและหมายเหตุ (หรือ "—" เมื่อไม่มี)', () => {
    render(
      <StockMovementsTable
        movements={[
          makeMovement({ id: 1, reason: 'หมายเหตุ ก' }),
          makeMovement({ id: 2, reason: null }),
        ]}
      />,
    );

    expect(screen.getAllByText('ผู้ดูแล')).toHaveLength(2);
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
