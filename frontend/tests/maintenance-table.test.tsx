import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  MaintenanceTable,
  MaintenanceStatusBadge,
  MAINTENANCE_STATUS_LABELS,
  MAINTENANCE_STATUS_OPTIONS,
  formatDateTime,
} from '@/components/maintenance/maintenance-table';
import type { Asset, MaintenanceFull, MaintenanceStatus } from '@/lib/types';

// MaintenanceTable ใช้ useRouter — mock เพื่อไม่ต้องมี router จริงใน jsdom
const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

const asset: Asset & { location: null } = {
  id: 10,
  assetTag: 'A-001',
  serialNumber: 'SN-001',
  type: 'PRINTER',
  brand: null,
  model: 'HP-100',
  locationId: null,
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
  location: null,
};

function makeMaintenance(
  overrides: Partial<MaintenanceFull> = {},
): MaintenanceFull {
  return {
    id: 1,
    assetId: 10,
    dispatcherId: 100,
    technicianId: null,
    reviewedBy: null,
    status: 'OPEN',
    issueDetails: 'กระดาษติด',
    requesterName: null,
    requesterContact: null,
    symptom: null,
    repairDetails: null,
    cost: null,
    reviewNotes: null,
    usedLoaner: false,
    loanerAssetId: null,
    loanerPageStart: null,
    loanerPageEnd: null,
    totalPageAtRepair: null,
    partReplacedAt: null,
    claimedAt: null,
    completedAt: null,
    reviewedAt: null,
    createdAt: '2026-01-15T03:30:00.000Z',
    asset,
    dispatcher: null,
    technician: null,
    reviewer: null,
    loanerAsset: null,
    components: [],
    ...overrides,
  };
}

describe('MaintenanceTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('แสดงหัวคอลัมน์ครบถ้วนตามสัญญา', () => {
    render(<MaintenanceTable items={[makeMaintenance()]} />);

    for (const header of [
      'งาน#',
      'ครุภัณฑ์',
      'อาการ',
      'สถานะ',
      'ช่างผู้รับ',
      'วันที่แจ้ง',
    ]) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }
  });

  it('แสดงหนึ่งแถวต่อหนึ่งรายการจาก props พร้อมเลขงาน', () => {
    render(
      <MaintenanceTable
        items={[
          makeMaintenance({ id: 1 }),
          makeMaintenance({ id: 2 }),
        ]}
      />,
    );

    expect(screen.getAllByTestId('maintenance-row')).toHaveLength(2);
    expect(screen.getByText('#1')).toBeInTheDocument();
    expect(screen.getByText('#2')).toBeInTheDocument();
  });

  it('แสดงรหัสครุภัณฑ์และรุ่นจาก relation asset', () => {
    render(<MaintenanceTable items={[makeMaintenance()]} />);

    expect(screen.getByText('A-001')).toBeInTheDocument();
    expect(screen.getByText('HP-100')).toBeInTheDocument();
  });

  it('แปลงสถานะเป็นป้ายภาษาไทยทุกค่าตาม MAINTENANCE_STATUS_LABELS', () => {
    const statuses: MaintenanceStatus[] = [
      'OPEN',
      'IN_PROGRESS',
      'COMPLETED',
      'REVIEWED',
    ];
    render(
      <MaintenanceTable
        items={statuses.map((status, index) =>
          makeMaintenance({ id: index + 1, status }),
        )}
      />,
    );

    for (const status of statuses) {
      expect(
        screen.getByText(MAINTENANCE_STATUS_LABELS[status]),
      ).toBeInTheDocument();
    }
  });

  it('แสดง "—" แทนช่างผู้รับเมื่อยังไม่มี technician', () => {
    render(
      <MaintenanceTable items={[makeMaintenance({ technician: null })]} />,
    );

    // asset/อาการ มีค่า เหลือเพียงช่องช่างผู้รับที่เป็นค่าว่าง → 1 ขีด
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('แสดงชื่อช่างผู้รับเมื่อมี technician', () => {
    render(
      <MaintenanceTable
        items={[
          makeMaintenance({
            technician: {
              id: 5,
              name: 'ช่างสมชาย',
              email: 'tech@example.com',
              role: 'TECHNICIAN',
            },
          }),
        ]}
      />,
    );

    expect(screen.getByText('ช่างสมชาย')).toBeInTheDocument();
  });

  it('แสดง "—" แทนอาการเมื่อไม่มี issueDetails', () => {
    render(
      <MaintenanceTable
        items={[makeMaintenance({ issueDetails: null })]}
      />,
    );

    // issueDetails ว่าง + technician ว่าง = 2 ขีด
    expect(screen.getAllByText('—')).toHaveLength(2);
  });

  it('ไม่แสดงแถวใดเลยเมื่อ items ว่าง แต่ยังคงหัวตาราง', () => {
    render(<MaintenanceTable items={[]} />);

    expect(screen.queryAllByTestId('maintenance-row')).toHaveLength(0);
    expect(screen.getByText('งาน#')).toBeInTheDocument();
    expect(screen.getByTestId('maintenance-table')).toBeInTheDocument();
  });

  it('กดแถวแล้วนำทางไปหน้า detail ของงานนั้น', async () => {
    const user = userEvent.setup();
    render(<MaintenanceTable items={[makeMaintenance({ id: 42 })]} />);

    await user.click(screen.getByTestId('maintenance-row'));

    expect(push).toHaveBeenCalledWith('/maintenance/42');
  });
});

describe('MaintenanceStatusBadge', () => {
  it('แสดงป้ายข้อความภาษาไทยตามสถานะ', () => {
    render(<MaintenanceStatusBadge status="IN_PROGRESS" />);

    const badge = screen.getByText('กำลังซ่อม');
    expect(badge).toBeInTheDocument();
    expect(badge.tagName).toBe('SPAN');
  });
});

describe('MAINTENANCE_STATUS_OPTIONS', () => {
  it('มีตัวเลือกครบ 4 สถานะพร้อมป้ายภาษาไทย', () => {
    expect(MAINTENANCE_STATUS_OPTIONS).toHaveLength(4);
    for (const option of MAINTENANCE_STATUS_OPTIONS) {
      expect(option.label).toBe(MAINTENANCE_STATUS_LABELS[option.value]);
    }
  });
});

describe('formatDateTime', () => {
  it('คืน "—" เมื่อไม่มีค่า', () => {
    expect(formatDateTime(null)).toBe('—');
    expect(formatDateTime(undefined)).toBe('—');
    expect(formatDateTime('')).toBe('—');
  });

  it('คืน "—" เมื่อรูปแบบวันที่ไม่ถูกต้อง', () => {
    expect(formatDateTime('not-a-date')).toBe('—');
  });

  it('คืนข้อความวันที่ที่จัดรูปแบบแล้วเมื่อค่าถูกต้อง', () => {
    const result = formatDateTime('2026-01-15T03:30:00.000Z');

    expect(result).not.toBe('—');
    expect(result).toMatch(/\d/);
  });
});
