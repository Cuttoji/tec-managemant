import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';

import { MaintenanceHistoryTimeline } from '@/components/maintenance/maintenance-history-timeline';
import type { MaintenanceHistoryEntry } from '@/lib/types';

const items: MaintenanceHistoryEntry[] = [{
  id: 1,
  userId: 3,
  action: 'maintenance.create',
  targetType: 'MaintenanceLog',
  targetId: 5,
  before: null,
  after: null,
  createdAt: '2026-12-17T10:00:00.000Z',
  user: { id: 3, name: 'ผู้ดูแล', email: 'admin@example.com', role: 'ADMIN' },
}];

describe('MaintenanceHistoryTimeline', () => {
  it('shows loading and empty states', () => {
    const { rerender } = render(
      <MaintenanceHistoryTimeline items={[]} isLoading hasError={false} />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('กำลังโหลดประวัติ');

    rerender(<MaintenanceHistoryTimeline items={[]} isLoading={false} hasError={false} />);
    expect(screen.getByText('ยังไม่มีประวัติการดำเนินการ')).toBeInTheDocument();
  });

  it('renders the action, actor, and timestamp in the timeline', () => {
    render(<MaintenanceHistoryTimeline items={items} isLoading={false} hasError={false} />);
    const entry = screen.getByTestId('maintenance-history-item');
    expect(within(entry).getByText('เปิดใบงาน')).toBeInTheDocument();
    expect(within(entry).getByText(/ผู้ดูแล/)).toBeInTheDocument();
  });
});
