import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  AssetTable,
  ASSET_TYPE_LABELS,
  ASSET_TYPE_OPTIONS,
} from '@/components/assets/asset-table';
import {
  DataTable,
  type DataTableColumn,
} from '@/components/data-table/data-table';
import type { Asset, AssetType } from '@/lib/types';

// AssetTable ใช้ useRouter — mock เพื่อไม่ต้องมี router จริงใน jsdom
const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

function makeAsset(overrides: Partial<Asset> = {}): Asset {
  return {
    id: 1,
    assetTag: 'A-001',
    serialNumber: 'SN-001',
    type: 'PRINTER',
    brand: null,
    model: 'HP-100',
    locationId: 10,
    customerId: null,
    contractId: null,
    cpu: null,
    ramGb: null,
    storageType: null,
    storageGb: null,
    purchaseDate: null,
    isActive: true,
    needsReview: false,
    retiredAt: null,
    approvedBy: null,
    approvedAt: null,
    rejectedBy: null,
    rejectedAt: null,
    location: {
      id: 10,
      name: 'อาคาร A',
      building: null,
      floor: null,
      mapImageUrl: null,
      customerId: null,
    },
    ...overrides,
  };
}

describe('AssetTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('แสดงหัวคอลัมน์ครบถ้วนตามสัญญา', () => {
    render(<AssetTable assets={[makeAsset()]} />);

    for (const header of [
      'รหัสครุภัณฑ์',
      'ประเภท',
      'รุ่น',
      'Serial',
      'ที่ตั้ง',
      'สถานะ',
      'ตรวจสอบ',
    ]) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }
  });

  it('แสดงหนึ่งแถวต่อหนึ่งทรัพย์สินจาก props', () => {
    render(
      <AssetTable
        assets={[
          makeAsset({ id: 1, assetTag: 'A-001' }),
          makeAsset({ id: 2, assetTag: 'A-002' }),
        ]}
      />,
    );

    expect(screen.getAllByTestId('asset-row')).toHaveLength(2);
    expect(screen.getByText('A-001')).toBeInTheDocument();
    expect(screen.getByText('A-002')).toBeInTheDocument();
  });

  it('แปลงประเภทเป็นป้ายภาษาไทยทุกค่า', () => {
    const types: AssetType[] = ['PRINTER', 'COMPUTER', 'SCANNER', 'OTHER'];
    render(
      <AssetTable
        assets={types.map((type, index) =>
          makeAsset({ id: index + 1, type }),
        )}
      />,
    );

    for (const type of types) {
      expect(screen.getByText(ASSET_TYPE_LABELS[type])).toBeInTheDocument();
    }
  });

  it('แสดงรายละเอียดรุ่น/Serial/ที่ตั้ง เมื่อมีข้อมูล', () => {
    render(
      <AssetTable
        assets={[makeAsset({ model: 'Epson L3210', serialNumber: 'SN-XYZ' })]}
      />,
    );

    expect(screen.getByText('Epson L3210')).toBeInTheDocument();
    expect(screen.getByText('SN-XYZ')).toBeInTheDocument();
    expect(screen.getByText('อาคาร A')).toBeInTheDocument();
  });

  it('แสดง "—" แทนฟิลด์ที่ไม่มีค่า (assetTag/model/serial/location)', () => {
    render(
      <AssetTable
        assets={[
          makeAsset({
            assetTag: null,
            model: null,
            serialNumber: null,
            location: null,
          }),
        ]}
      />,
    );

    // 4 ฟิลด์ว่าง + ช่อง "ตรวจสอบ" ที่ไม่ต้องตรวจสอบ = 5 เครื่องหมายขีด
    expect(screen.getAllByText('—')).toHaveLength(5);
  });

  it('แสดงสถานะ "ใช้งาน"/"ไม่ใช้งาน" ตามค่า isActive', () => {
    render(
      <AssetTable
        assets={[
          makeAsset({ id: 1, isActive: true }),
          makeAsset({ id: 2, isActive: false }),
        ]}
      />,
    );

    expect(screen.getByText('ใช้งาน')).toBeInTheDocument();
    expect(screen.getByText('ไม่ใช้งาน')).toBeInTheDocument();
  });

  it('แสดงป้าย "รอตรวจสอบ" เฉพาะรายการที่ needsReview', () => {
    render(
      <AssetTable
        assets={[
          makeAsset({ id: 1, needsReview: true }),
          makeAsset({ id: 2, needsReview: false }),
        ]}
      />,
    );

    expect(screen.getByText('รอตรวจสอบ')).toBeInTheDocument();
  });

  it('ไม่แสดงแถวใดเลยเมื่อ assets ว่าง แต่ยังคงหัวตาราง', () => {
    render(<AssetTable assets={[]} />);

    expect(screen.queryAllByTestId('asset-row')).toHaveLength(0);
    expect(screen.getByText('รหัสครุภัณฑ์')).toBeInTheDocument();
    expect(screen.getByTestId('asset-table')).toBeInTheDocument();
  });

  it('กดแถวแล้วนำทางไปหน้า detail ของทรัพย์สินนั้น', async () => {
    const user = userEvent.setup();
    render(<AssetTable assets={[makeAsset({ id: 42 })]} />);

    await user.click(screen.getByTestId('asset-row'));

    expect(push).toHaveBeenCalledWith('/assets/42');
  });
});

describe('ASSET_TYPE_OPTIONS', () => {
  it('มีตัวเลือกครบ 4 ประเภทพร้อมป้ายภาษาไทย', () => {
    expect(ASSET_TYPE_OPTIONS).toHaveLength(4);
    for (const option of ASSET_TYPE_OPTIONS) {
      expect(option.label).toBe(ASSET_TYPE_LABELS[option.value]);
    }
  });
});

// ─── ทดสอบ DataTable กลางโดยตรง (generic presentational) ───────────────────────

interface Row {
  id: number;
  name: string;
  qty: number;
}

const columns: DataTableColumn<Row>[] = [
  { key: 'name', header: 'ชื่อ', render: (row) => row.name },
  { key: 'qty', header: 'จำนวน', render: (row) => <span>{row.qty}</span> },
];

describe('DataTable (generic)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('เรนเดอร์หัวคอลัมน์และค่าจาก render ของแต่ละคอลัมน์', () => {
    render(
      <DataTable<Row>
        testId="demo-table"
        rowTestId="demo-row"
        columns={columns}
        rows={[
          { id: 1, name: 'ปากกา', qty: 3 },
          { id: 2, name: 'สมุด', qty: 5 },
        ]}
        getRowId={(row) => row.id}
      />,
    );

    expect(screen.getByText('ชื่อ')).toBeInTheDocument();
    expect(screen.getByText('จำนวน')).toBeInTheDocument();
    expect(screen.getAllByTestId('demo-row')).toHaveLength(2);
    expect(screen.getByText('ปากกา')).toBeInTheDocument();
    expect(screen.getByText('สมุด')).toBeInTheDocument();
  });

  it('ส่ง row ที่ถูกกดกลับผ่าน onRowClick', async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    const rows: Row[] = [
      { id: 1, name: 'ปากกา', qty: 3 },
      { id: 2, name: 'สมุด', qty: 5 },
    ];

    render(
      <DataTable<Row>
        testId="demo-table"
        rowTestId="demo-row"
        columns={columns}
        rows={rows}
        getRowId={(row) => row.id}
        onRowClick={onRowClick}
      />,
    );

    await user.click(screen.getAllByTestId('demo-row')[1]);

    expect(onRowClick).toHaveBeenCalledTimes(1);
    expect(onRowClick).toHaveBeenCalledWith(rows[1]);
  });

  it('ยังเรนเดอร์ตารางแต่ไม่มีแถวเมื่อ rows ว่าง', () => {
    render(
      <DataTable<Row>
        testId="demo-table"
        rowTestId="demo-row"
        columns={columns}
        rows={[]}
        getRowId={(row) => row.id}
      />,
    );

    expect(screen.getByTestId('demo-table')).toBeInTheDocument();
    expect(screen.queryAllByTestId('demo-row')).toHaveLength(0);
  });
});
