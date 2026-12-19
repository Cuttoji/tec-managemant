import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PartTable } from '@/components/parts/part-table';
import type { Part } from '@/lib/types';

function makePart(overrides: Partial<Part> = {}): Part {
  return {
    id: 1,
    code: 'P-001',
    name: 'ลูกกลิ้ง (Roller)',
    kind: 'PART',
    unit: 'ชิ้น',
    minQty: 2,
    isActive: true,
    ...overrides,
  };
}

const handlers = { onEdit: vi.fn(), onDelete: vi.fn() };

function renderTable(props: Partial<React.ComponentProps<typeof PartTable>> = {}) {
  return render(<PartTable parts={[makePart()]} canManage={false} {...handlers} {...props} />);
}

describe('PartTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('แสดงหัวคอลัมน์ครบถ้วนตามสัญญา', () => {
    renderTable();

    for (const header of ['รหัส', 'ชื่อ', 'ประเภท', 'หน่วย', 'จุดสั่งซื้อ', 'สถานะ']) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }
  });

  it('แสดงหนึ่งแถวต่อหนึ่งรายการ พร้อมรหัสและชื่อ', () => {
    renderTable({
      parts: [
        makePart({ id: 1, code: 'P-001', name: 'ลูกกลิ้ง' }),
        makePart({ id: 2, code: 'C-010', name: 'ผงหมึก', kind: 'CONSUMABLE' }),
      ],
    });

    expect(screen.getAllByTestId('part-row')).toHaveLength(2);
    expect(screen.getByText('P-001')).toBeInTheDocument();
    expect(screen.getByText('ผงหมึก')).toBeInTheDocument();
  });

  it('แสดงป้ายประเภทตาม kind', () => {
    renderTable({
      parts: [
        makePart({ id: 1, kind: 'PART' }),
        makePart({ id: 2, kind: 'CONSUMABLE', code: 'C-1' }),
      ],
    });

    expect(screen.getByText('อะไหล่')).toBeInTheDocument();
    expect(screen.getByText('วัสดุสิ้นเปลือง')).toBeInTheDocument();
  });

  it('แสดง "—" เมื่อไม่ได้ตั้งจุดสั่งซื้อ', () => {
    renderTable({ parts: [makePart({ minQty: null })] });

    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('ซ่อนปุ่มแก้ไข/ลบเมื่อไม่มีสิทธิ์ (canManage = false)', () => {
    renderTable({ canManage: false });

    expect(screen.queryByTestId('part-edit-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('part-delete-button')).not.toBeInTheDocument();
  });

  it('แสดงปุ่มแก้ไข/ลบเมื่อ canManage และเรียก handler ด้วยรายการนั้น', async () => {
    const user = userEvent.setup();
    const part = makePart({ id: 42 });
    renderTable({ parts: [part], canManage: true });

    await user.click(screen.getByTestId('part-edit-button'));
    await user.click(screen.getByTestId('part-delete-button'));

    expect(handlers.onEdit).toHaveBeenCalledWith(part);
    expect(handlers.onDelete).toHaveBeenCalledWith(part);
  });
});
