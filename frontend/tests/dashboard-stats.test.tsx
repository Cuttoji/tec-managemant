import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

import { DashboardStats } from '@/components/dashboard/dashboard-stats';
import { useAssetStats, useMaintenanceStats } from '@/hooks/useStats';
import type { AssetStats, MaintenanceStats } from '@/lib/types';

vi.mock('@/hooks/useStats');

const mockedAssetStats = vi.mocked(useAssetStats);
const mockedMaintenanceStats = vi.mocked(useMaintenanceStats);

function swr<T>(data: T | undefined, error: Error | undefined, isLoading = false) {
  return { data, error, isLoading, isValidating: false, mutate: vi.fn() };
}

describe('DashboardStats', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('แสดง loading state ขณะโหลดสถิติ', () => {
    mockedAssetStats.mockReturnValue(
      swr<AssetStats>(undefined, undefined, true) as unknown as ReturnType<typeof useAssetStats>,
    );
    mockedMaintenanceStats.mockReturnValue(
      swr<MaintenanceStats>(undefined, undefined, true) as unknown as ReturnType<
        typeof useMaintenanceStats
      >,
    );

    render(<DashboardStats />);

    expect(screen.getByTestId('loading-state')).toBeInTheDocument();
    expect(screen.queryByTestId('dashboard-stat-total')).not.toBeInTheDocument();
  });

  it('แสดง error state เมื่อโหลดสถิติไม่สำเร็จ', () => {
    mockedAssetStats.mockReturnValue(
      swr<AssetStats>(undefined, new Error('network')) as unknown as ReturnType<
        typeof useAssetStats
      >,
    );
    mockedMaintenanceStats.mockReturnValue(
      swr<MaintenanceStats>(undefined, undefined) as unknown as ReturnType<
        typeof useMaintenanceStats
      >,
    );

    render(<DashboardStats />);

    expect(screen.getByTestId('error-state')).toBeInTheDocument();
    expect(screen.getByText('โหลดสถิติไม่สำเร็จ')).toBeInTheDocument();
  });

  it('แสดงการ์ดสถิติ 4 ใบพร้อมค่าที่คำนวณจาก backend', () => {
    mockedAssetStats.mockReturnValue(
      swr<AssetStats>({ total: 217, needsReview: 5, active: 200, retired: 12 }, undefined) as unknown as ReturnType<
        typeof useAssetStats
      >,
    );
    mockedMaintenanceStats.mockReturnValue(
      swr<MaintenanceStats>({ open: 3, inProgress: 2, completed: 10, reviewed: 4 }, undefined) as unknown as ReturnType<
        typeof useMaintenanceStats
      >,
    );

    render(<DashboardStats />);

    for (const label of [
      'ครุภัณฑ์ทั้งหมด',
      'รอตรวจสอบ',
      'งานซ่อมที่เปิดอยู่',
      'งานซ่อมที่เสร็จแล้ว',
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }

    expect(screen.getByTestId('dashboard-stat-total')).toHaveTextContent('217');
    expect(screen.getByTestId('dashboard-stat-needs-review')).toHaveTextContent('5');
    // open + inProgress = 3 + 2
    expect(screen.getByTestId('dashboard-stat-open-maintenance')).toHaveTextContent('5');
    // completed + reviewed = 10 + 4
    expect(screen.getByTestId('dashboard-stat-completed-maintenance')).toHaveTextContent('14');
  });
});
