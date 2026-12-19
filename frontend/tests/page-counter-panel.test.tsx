import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PageCounterPanel } from '@/components/assets/page-counter-panel';
import {
  createPageCounter,
  deletePageCounter,
  updatePageCounter,
  usePageHistory,
} from '@/hooks/usePageCounters';
import { useSession } from '@/hooks/useSession';
import type { PageCounter, SessionUser } from '@/lib/types';

vi.mock('@/hooks/usePageCounters', () => ({
  usePageHistory: vi.fn(),
  createPageCounter: vi.fn(),
  updatePageCounter: vi.fn(),
  deletePageCounter: vi.fn(),
}));

vi.mock('@/hooks/useSession');

const mockedUsePageHistory = vi.mocked(usePageHistory);
const mockedCreate = vi.mocked(createPageCounter);
const mockedUpdate = vi.mocked(updatePageCounter);
const mockedDelete = vi.mocked(deletePageCounter);
const mockedUseSession = vi.mocked(useSession);

const admin: SessionUser = {
  id: 'u1',
  name: 'ผู้ดูแลระบบ',
  email: 'admin@example.com',
  role: 'ADMIN',
  permissions: [],
};

/** 3 รายการ เรียงเก่า → ใหม่ (ตรงกับ GET /page-history) */
const items: PageCounter[] = [
  {
    id: 1,
    assetId: 1,
    total: 1000,
    totalBw: 1000,
    totalColor: 0,
    maintenanceId: null,
    source: 'MANUAL',
    recordedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 2,
    assetId: 1,
    total: 1500,
    totalBw: 1200,
    totalColor: 300,
    maintenanceId: null,
    source: 'BRADMIN_IMPORT',
    recordedAt: '2026-02-01T00:00:00Z',
  },
  {
    id: 3,
    assetId: 1,
    total: 2000,
    totalBw: 1600,
    totalColor: 400,
    maintenanceId: null,
    source: 'MANUAL',
    recordedAt: '2026-03-01T00:00:00Z',
  },
];

function mockSession(user: SessionUser) {
  mockedUseSession.mockReturnValue({
    session: { user },
    user,
    isLoading: false,
    error: undefined,
    mutate: vi.fn(),
  } as unknown as ReturnType<typeof useSession>);
}

function mockHistory(data: PageCounter[]) {
  mockedUsePageHistory.mockReturnValue({
    data,
    error: undefined,
    isLoading: false,
    isValidating: false,
    mutate: vi.fn(),
  } as unknown as ReturnType<typeof usePageHistory>);
}

describe('PageCounterPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSession(admin);
    mockHistory(items);
  });

  it('แสดงตารางประวัติ (ล่าสุดก่อน) แยกขาวดำ/สี และกราฟเมื่อมีข้อมูล', () => {
    render(<PageCounterPanel assetId={1} />);

    const rows = screen.getAllByTestId('page-counter-row');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('2,000');
    expect(rows[0]).toHaveTextContent('1,600');
    expect(rows[0]).toHaveTextContent('400');
    expect(rows[0]).toHaveTextContent('กรอกเอง');
    expect(rows[1]).toHaveTextContent('นำเข้า BRAdmin');

    expect(screen.getByTestId('page-history-chart')).toBeInTheDocument();
  });

  it('ไม่แสดงกราฟเมื่อมีข้อมูลไม่ถึง 2 รายการ และแสดง empty state เมื่อไม่มีข้อมูล', () => {
    mockHistory([items[0]]);
    const { rerender } = render(<PageCounterPanel assetId={1} />);
    expect(screen.queryByTestId('page-history-chart')).not.toBeInTheDocument();

    mockHistory([]);
    rerender(<PageCounterPanel assetId={1} />);
    expect(screen.getByTestId('empty-state')).toBeInTheDocument();
  });

  it('บล็อกการบันทึกเมื่อค่าน้อยกว่าครั้งล่าสุด และไม่เรียก createPageCounter', async () => {
    const user = userEvent.setup();
    render(<PageCounterPanel assetId={1} />);

    await user.click(screen.getByTestId('page-counter-add-button'));
    await user.type(screen.getByLabelText('จำนวนหน้ารวม *'), '1000');
    await user.click(screen.getByTestId('page-counter-form-submit'));

    expect(
      await screen.findByText('ต้องไม่น้อยกว่าครั้งล่าสุด (2,000)'),
    ).toBeInTheDocument();
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('submit ฟอร์มที่ถูกต้องแล้วเรียก createPageCounter ด้วยค่าที่ coerce แล้ว', async () => {
    const user = userEvent.setup();
    render(<PageCounterPanel assetId={1} />);

    await user.click(screen.getByTestId('page-counter-add-button'));
    await user.type(screen.getByLabelText('จำนวนหน้ารวม *'), '2500');
    await user.type(screen.getByLabelText('จำนวนขาวดำ'), '2000');
    await user.type(screen.getByLabelText('จำนวนสี'), '500');
    await user.click(screen.getByTestId('page-counter-form-submit'));

    await waitFor(() =>
      expect(mockedCreate).toHaveBeenCalledWith(1, {
        total: 2500,
        totalBw: 2000,
        totalColor: 500,
        recordedAt: undefined,
      }),
    );
  });

  it('แสดง error เมื่อขาวดำ + สี ไม่เท่ากับจำนวนหน้ารวม', async () => {
    const user = userEvent.setup();
    render(<PageCounterPanel assetId={1} />);

    await user.click(screen.getByTestId('page-counter-add-button'));
    await user.type(screen.getByLabelText('จำนวนหน้ารวม *'), '3000');
    await user.type(screen.getByLabelText('จำนวนขาวดำ'), '2000');
    await user.type(screen.getByLabelText('จำนวนสี'), '500');
    await user.click(screen.getByTestId('page-counter-form-submit'));

    expect(
      await screen.findByText('จำนวนขาวดำ + สี ต้องรวมเท่ากับจำนวนหน้ารวม'),
    ).toBeInTheDocument();
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('แสดง error เมื่อจำนวนหน้าเกินเพดาน MAX_PAGE_COUNTER', async () => {
    const user = userEvent.setup();
    render(<PageCounterPanel assetId={1} />);

    await user.click(screen.getByTestId('page-counter-add-button'));
    await user.type(screen.getByLabelText('จำนวนหน้ารวม *'), '10000001');
    await user.click(screen.getByTestId('page-counter-form-submit'));

    expect(
      await screen.findByText('กรุณากรอกจำนวนหน้ารวมเป็นจำนวนเต็ม 0 - 10,000,000'),
    ).toBeInTheDocument();
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('กดแก้ไขแล้วเรียก updatePageCounter ด้วยค่าใหม่', async () => {
    const user = userEvent.setup();
    render(<PageCounterPanel assetId={1} />);

    await user.click(screen.getAllByTestId('page-counter-edit-button')[0]);
    const total = screen.getByLabelText('จำนวนหน้ารวม *');
    const bw = screen.getByLabelText('จำนวนขาวดำ');
    await user.clear(total);
    await user.type(total, '2100');
    await user.clear(bw);
    await user.type(bw, '1700');
    await user.click(screen.getByTestId('page-counter-form-submit'));

    await waitFor(() =>
      expect(mockedUpdate).toHaveBeenCalledWith(1, 3, {
        total: 2100,
        totalBw: 1700,
        totalColor: 400,
        recordedAt: '2026-03-01',
      }),
    );
  });

  it('กดลบแล้วเรียก deletePageCounter ด้วย assetId และ counterId', async () => {
    const user = userEvent.setup();
    render(<PageCounterPanel assetId={1} />);

    await user.click(screen.getAllByTestId('page-counter-delete-button')[0]);

    await waitFor(() => expect(mockedDelete).toHaveBeenCalledWith(1, 3));
  });

  it('ซ่อนปุ่มบันทึก/แก้/ลบ เมื่อไม่มีสิทธิ์ แต่ยังเห็นประวัติ', () => {
    const technician: SessionUser = {
      id: 'u2',
      name: 'ช่างสมชาย',
      email: 'tech@example.com',
      role: 'TECHNICIAN',
      permissions: [],
    };
    mockSession(technician);
    render(<PageCounterPanel assetId={1} />);

    expect(screen.queryByTestId('page-counter-add-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('page-counter-edit-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('page-counter-delete-button')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('page-counter-row')).toHaveLength(3);
  });
});
