import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CustomerTable } from '@/components/customers/customer-table';
import type { CustomerWithCounts } from '@/lib/types';

function makeCustomer(
  overrides: Partial<CustomerWithCounts> = {},
): CustomerWithCounts {
  return {
    id: 1,
    name: 'บริษัท แอนด์ ซัน จำกัด',
    contactName: 'สมชาย ใจดี',
    phone: '02-123-4567',
    email: 'contact@example.com',
    isActive: true,
    notes: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    _count: { assets: 3, contracts: 2, locations: 1 },
    ...overrides,
  };
}

const handlers = {
  onEdit: vi.fn(),
  onDelete: vi.fn(),
};

function renderTable(
  props: Partial<React.ComponentProps<typeof CustomerTable>> = {},
) {
  return render(
    <CustomerTable customers={[makeCustomer()]} canManage={false} canDelete={false} {...handlers} {...props} />,
  );
}

describe('CustomerTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('แสดงหัวคอลัมน์ครบถ้วนตามสัญญา', () => {
    renderTable();

    for (const header of ['ชื่อลูกค้า', 'ผู้ติดต่อ', 'โทรศัพท์', 'อีเมล', 'สถานะ', 'สรุป']) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }
  });

  it('แสดงหนึ่งแถวต่อหนึ่งลูกค้าจาก props พร้อมชื่อ', () => {
    renderTable({
      customers: [
        makeCustomer({ id: 1, name: 'บริษัท แอนด์ ซัน จำกัด' }),
        makeCustomer({ id: 2, name: 'ห้างค้าปลีก เอ็นจิเนียริ่ง' }),
      ],
    });

    expect(screen.getAllByTestId('customer-row')).toHaveLength(2);
    expect(screen.getByText('บริษัท แอนด์ ซัน จำกัด')).toBeInTheDocument();
    expect(screen.getByText('ห้างค้าปลีก เอ็นจิเนียริ่ง')).toBeInTheDocument();
  });

  it('แสดงจำนวนจาก _count ในคอลัมน์สรุป', () => {
    renderTable({
      customers: [makeCustomer({ _count: { assets: 7, contracts: 2, locations: 1 } })],
    });

    const summaryCell = screen.getByText((content, element) =>
      element?.tagName === 'TD' && content.includes('7'),
    );
    expect(summaryCell.textContent).toContain('7');
    expect(summaryCell.textContent).toContain('2');
    expect(summaryCell.textContent).toContain('1');
  });

  it('แสดง "—" แทนค่าที่ไม่มี (contactName, phone, email)', () => {
    renderTable({
      customers: [makeCustomer({ contactName: null, phone: null, email: null })],
    });

    expect(screen.getAllByText('—')).toHaveLength(3);
  });

  it('ไม่แสดงแถวใดเลยเมื่อ customers ว่าง แต่ยังคงหัวตาราง', () => {
    renderTable({ customers: [] });

    expect(screen.queryAllByTestId('customer-row')).toHaveLength(0);
    expect(screen.getByText('ชื่อลูกค้า')).toBeInTheDocument();
    expect(screen.getByTestId('customer-table')).toBeInTheDocument();
  });

  it('ซ่อนปุ่มแก้ไข/ลบ เมื่อไม่มีสิทธิ์ (canManage/canDelete = false)', () => {
    renderTable({ canManage: false, canDelete: false });

    expect(screen.queryByTestId('customer-edit-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('customer-delete-button')).not.toBeInTheDocument();
  });

  it('แสดงปุ่มแก้ไขเมื่อ canManage และเรียก onEdit ด้วยลูกค้านั้น', async () => {
    const user = userEvent.setup();
    const customer = makeCustomer({ id: 42, name: 'ลูกค้ารายใหญ่' });
    renderTable({ customers: [customer], canManage: true });

    await user.click(screen.getByTestId('customer-edit-button'));

    expect(handlers.onEdit).toHaveBeenCalledWith(customer);
    expect(screen.queryByTestId('customer-delete-button')).not.toBeInTheDocument();
  });

  it('แสดงปุ่มลบเมื่อ canDelete และเรียก onDelete ด้วยลูกค้านั้น', async () => {
    const user = userEvent.setup();
    const customer = makeCustomer({ id: 9 });
    renderTable({ customers: [customer], canDelete: true });

    await user.click(screen.getByTestId('customer-delete-button'));

    expect(handlers.onDelete).toHaveBeenCalledWith(customer);
    expect(screen.queryByTestId('customer-edit-button')).not.toBeInTheDocument();
  });

  it('แสดงสถานะ "ใช้งานอยู่" เมื่อ isActive = true', () => {
    renderTable({ customers: [makeCustomer({ isActive: true })] });

    expect(screen.getByText('ใช้งานอยู่')).toBeInTheDocument();
  });

  it('แสดงสถานะ "ปิดการใช้งาน" เมื่อ isActive = false', () => {
    renderTable({ customers: [makeCustomer({ isActive: false })] });

    expect(screen.getByText('ปิดการใช้งาน')).toBeInTheDocument();
  });
});
