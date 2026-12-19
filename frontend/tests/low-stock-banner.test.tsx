import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

import { LowStockBanner } from '@/components/dashboard/low-stock-banner';
import { useLowStock } from '@/hooks/useStock';
import type { LowStockItem } from '@/lib/types';

vi.mock('@/hooks/useStock', () => ({
  useLowStock: vi.fn(),
}));

const mockedUseLowStock = vi.mocked(useLowStock);

function swr(
  data: LowStockItem[] | undefined,
  error: Error | undefined = undefined,
  isLoading = false,
) {
  return { data, error, isLoading, isValidating: false, mutate: vi.fn() };
}

function makeItem(overrides: Partial<LowStockItem> = {}): LowStockItem {
  return {
    partId: 5,
    qty: 1,
    minQty: 3,
    shortfall: 2,
    part: { id: 5, code: 'P-001', name: 'ลูกกลิ้ง', kind: 'PART', unit: 'ชิ้น', minQty: 3 },
    ...overrides,
  };
}

describe('LowStockBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ซ่อนตัวเองระหว่างโหลด', () => {
    mockedUseLowStock.mockReturnValue(
      swr(undefined, undefined, true) as unknown as ReturnType<typeof useLowStock>,
    );

    render(<LowStockBanner />);

    expect(screen.queryByTestId('low-stock-banner')).not.toBeInTheDocument();
  });

  it('ซ่อนตัวเองเมื่อเกิดข้อผิดพลาด', () => {
    mockedUseLowStock.mockReturnValue(
      swr(undefined, new Error('network')) as unknown as ReturnType<typeof useLowStock>,
    );

    render(<LowStockBanner />);

    expect(screen.queryByTestId('low-stock-banner')).not.toBeInTheDocument();
  });

  it('ซ่อนตัวเองเมื่อไม่มีรายการใกล้หมด', () => {
    mockedUseLowStock.mockReturnValue(
      swr([]) as unknown as ReturnType<typeof useLowStock>,
    );

    render(<LowStockBanner />);

    expect(screen.queryByTestId('low-stock-banner')).not.toBeInTheDocument();
  });

  it('แสดงรายการใกล้หมดพร้อมจำนวนที่ขาดและลิงก์ไปหน้าสต็อก', () => {
    mockedUseLowStock.mockReturnValue(
      swr([makeItem()]) as unknown as ReturnType<typeof useLowStock>,
    );

    render(<LowStockBanner />);

    expect(screen.getByTestId('low-stock-banner')).toBeInTheDocument();
    expect(screen.getByText(/วัสดุ\/อะไหล่ใกล้หมด 1 รายการ/)).toBeInTheDocument();
    expect(screen.getByText(/ลูกกลิ้ง/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'ดูสต็อกทั้งหมด' })).toHaveAttribute('href', '/stock');
  });
});
