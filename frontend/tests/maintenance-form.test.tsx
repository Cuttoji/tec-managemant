import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { MaintenanceForm } from '@/components/maintenance/maintenance-form';

vi.mock('@/components/maintenance/asset-picker', () => ({
  AssetPicker: ({ onChange }: { onChange: (id: number) => void }) => (
    <button type="button" onClick={() => onChange(12)}>เลือกเครื่องทดสอบ</button>
  ),
}));

vi.mock('@/hooks/useAssets', () => ({
  useAsset: vi.fn(() => ({
    data: {
      id: 12,
      type: 'PRINTER',
      model: 'LaserJet Pro 400',
      assetTag: 'PRT-001',
      serialNumber: 'SN123456',
      location: { name: 'ชั้น 1 ห้อง server' },
      contract: { name: 'สัญญาซ่อมบำรุงปี 2569' },
      pageCounters: [{ total: 15250, recordedAt: '2026-01-15T00:00:00Z' }],
    },
    isLoading: false,
  })),
  useAssets: vi.fn(),
}));

describe('MaintenanceForm', () => {
  it('submits requester details together with the selected asset and issue', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<MaintenanceForm onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: 'เลือกเครื่องทดสอบ' }));
    await user.type(screen.getByLabelText('อาการเสีย *'), 'เปิดเครื่องไม่ติด');
    await user.type(screen.getByLabelText('ชื่อผู้แจ้ง'), 'สมชาย');
    await user.type(screen.getByLabelText('ช่องทางติดต่อผู้แจ้ง'), '02-1234567');
    await user.type(screen.getByLabelText('อะไหล่เบิก'), 'ตลับหมึก');
    await user.click(screen.getByRole('button', { name: 'เปิดงานซ่อม' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toEqual({
      assetId: 12,
      issueDetails: 'เปิดเครื่องไม่ติด',
      requesterName: 'สมชาย',
      requesterContact: '02-1234567',
      partsRequested: 'ตลับหมึก',
    });
  });

  it('แสดงรายละเอียดครุภัณฑ์เมื่อเลือกเครื่องแล้ว', async () => {
    const user = userEvent.setup();
    render(<MaintenanceForm onSubmit={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'เลือกเครื่องทดสอบ' }));

    await waitFor(() =>
      expect(screen.getByText('สัญญาซ่อมบำรุงปี 2569')).toBeInTheDocument(),
    );
    expect(screen.getByText('LaserJet Pro 400')).toBeInTheDocument();
    expect(screen.getByText('ชั้น 1 ห้อง server')).toBeInTheDocument();
    expect(screen.getByText('PRT-001')).toBeInTheDocument();
    expect(screen.getByText('SN123456')).toBeInTheDocument();
    expect(screen.getByText('15250')).toBeInTheDocument();
  });
});
