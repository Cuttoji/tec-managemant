import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ClaimTable } from '@/components/claims/claim-table';
import type { ClaimRecord } from '@/lib/types';

function makeClaim(overrides: Partial<ClaimRecord> = {}): ClaimRecord {
  return {
    id: 1,
    claimNo: 'CLM-2569-001',
    supplierName: 'บริษัท ผู้จัดจำหน่าย จำกัด',
    partId: 5,
    qty: 2,
    sentAt: '2026-12-01T00:00:00Z',
    receivedAt: null,
    status: 'PENDING',
    note: null,
    createdBy: 1,
    createdAt: '2026-12-01T00:00:00Z',
    part: { id: 5, code: 'P-001', name: 'ลูกกลิ้ง', kind: 'PART', unit: 'ชิ้น' },
    createdByUser: { id: 1, name: 'ผู้ดูแล', email: 'admin@example.com' },
    ...overrides,
  };
}

const handlers = { onReceive: vi.fn(), onReject: vi.fn() };

function renderTable(props: Partial<React.ComponentProps<typeof ClaimTable>> = {}) {
  return render(
    <ClaimTable claims={[makeClaim()]} canManage={false} {...handlers} {...props} />,
  );
}

describe('ClaimTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('แสดงหัวคอลัมน์ครบถ้วนตามสัญญา', () => {
    renderTable();

    for (const header of ['เลขที่เคลม', 'ผู้ขาย', 'อะไหล่', 'จำนวน', 'วันที่ส่ง', 'สถานะ']) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }
  });

  it('แสดงข้อมูลเคลมพร้อมเลขที่และชื่อผู้ขาย', () => {
    renderTable();

    expect(screen.getByText('CLM-2569-001')).toBeInTheDocument();
    expect(screen.getByText('บริษัท ผู้จัดจำหน่าย จำกัด')).toBeInTheDocument();
    expect(screen.getAllByTestId('claim-row')).toHaveLength(1);
  });

  it('แสดงป้ายสถานะตามค่าที่ backend คืน', () => {
    renderTable({
      claims: [
        makeClaim({ id: 1, status: 'PENDING' }),
        makeClaim({ id: 2, status: 'RECEIVED', claimNo: 'A' }),
        makeClaim({ id: 3, status: 'REJECTED', claimNo: 'B' }),
      ],
    });

    expect(screen.getByText('รอดำเนินการ')).toBeInTheDocument();
    expect(screen.getByText('รับแล้ว')).toBeInTheDocument();
    expect(screen.getByText('ตีกลับ')).toBeInTheDocument();
  });

  it('ซ่อนปุ่มดำเนินการเมื่อไม่มีสิทธิ์ (canManage = false)', () => {
    renderTable({ canManage: false });

    expect(screen.queryByTestId('claim-receive-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('claim-reject-button')).not.toBeInTheDocument();
  });

  it('แสดงปุ่มรับของ/ตีกลับเมื่อ canManage และสถานะ PENDING', async () => {
    const user = userEvent.setup();
    const claim = makeClaim({ id: 7 });
    renderTable({ claims: [claim], canManage: true });

    await user.click(screen.getByTestId('claim-receive-button'));
    await user.click(screen.getByTestId('claim-reject-button'));

    expect(handlers.onReceive).toHaveBeenCalledWith(claim);
    expect(handlers.onReject).toHaveBeenCalledWith(claim);
  });

  it('ไม่แสดงปุ่มเมื่อสถานะไม่ใช่ PENDING แม้มีสิทธิ์', () => {
    renderTable({ claims: [makeClaim({ status: 'RECEIVED' })], canManage: true });

    expect(screen.queryByTestId('claim-receive-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('claim-reject-button')).not.toBeInTheDocument();
  });
});
