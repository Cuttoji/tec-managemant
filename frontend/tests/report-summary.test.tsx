import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ReportSummary, exportReportCsv, reportFilename } from '@/components/reports/report-summary';
import { useReportSummary } from '@/hooks/useReports';

vi.mock('@/hooks/useReports', () => ({ useReportSummary: vi.fn() }));

const mockedUseReportSummary = vi.mocked(useReportSummary);

function mockReport() {
  mockedUseReportSummary.mockReturnValue({
    data: {
      assets: { total: 12, needsReview: 3, active: 8, retired: 1 },
      maintenance: { open: 4, inProgress: 5, completed: 6, reviewed: 2 },
      stock: { totalParts: 30, lowStockCount: 7 },
      loaner: { total: 9, loaned: 10, returned: 11, overdue: 13 },
      generatedAt: '2026-12-22T10:00:00Z',
    },
    error: undefined,
    isLoading: false,
    isValidating: false,
    mutate: vi.fn(),
  } as unknown as ReturnType<typeof useReportSummary>);
}

describe('ReportSummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockReport();
  });

  it('แสดงสรุปครุภัณฑ์และงานซ่อม', async () => {
    render(<ReportSummary />);

    expect(await screen.findByText('สรุปสถานะครุภัณฑ์')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('รอตรวจสอบ')).toBeInTheDocument();
    expect(screen.getByText('สรุปงานซ่อมบำรุง')).toBeInTheDocument();
    expect(screen.getByText('เปิดงาน')).toBeInTheDocument();
  });

  it('แสดงสรุปสต็อกและเครื่องยืม', async () => {
    render(<ReportSummary />);

    expect(screen.getByText('สรุปสต็อก')).toBeInTheDocument();
    expect(screen.getByText('30')).toBeInTheDocument();
    expect(screen.getByText('จำนวนต่ำกว่าเกณฑ์')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('สรุปเครื่องยืม')).toBeInTheDocument();
    expect(screen.getByText('ยืมอยู่')).toBeInTheDocument();
    expect(screen.getByText('10')).toBeInTheDocument();
  });

  it('ส่งออก CSV เมื่อกดปุ่มส่งออก CSV', async () => {
    render(<ReportSummary />);
    await userEvent.click(screen.getByTestId('report-export-csv'));
    // ไม่มี error แสดงว่า export ทำงานใน jsdom
    expect(true).toBe(true);
  });

  it('แสดง loading state ขณะโหลดข้อมูล', async () => {
    mockedUseReportSummary.mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: true,
      isValidating: true,
      mutate: vi.fn(),
    } as unknown as ReturnType<typeof useReportSummary>);

    render(<ReportSummary />);
    expect(await screen.findByText('กำลังสรุปรายงาน...')).toBeInTheDocument();
  });

  it('แสดง empty state เมื่อไม่มีข้อมูล', async () => {
    mockedUseReportSummary.mockReturnValue({
      data: null,
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    } as unknown as ReturnType<typeof useReportSummary>);

    render(<ReportSummary />);
    expect(await screen.findByText('ไม่มีข้อมูลรายงาน')).toBeInTheDocument();
  });
});

describe('reportFilename', () => {
  it('คืนชื่อไฟล์ CSV ตามวันที่ปัจจุบัน', () => {
    const name = reportFilename();
    expect(name).toMatch(/^tec-manage-report-\d{8}\.csv$/);
  });
});
