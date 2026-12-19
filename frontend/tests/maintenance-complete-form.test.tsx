import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CompleteForm } from '@/components/maintenance/complete-form';

describe('CompleteForm', () => {
  it('submits the completion cost as a validated number', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<CompleteForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('รายละเอียดการซ่อม *'), 'เปลี่ยนชุดฟิวเซอร์');
    await user.type(screen.getByLabelText('ค่าใช้จ่าย (บาท)'), '1250.50');
    await user.click(screen.getByRole('button', { name: 'ปิดงาน' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      repairDetails: 'เปลี่ยนชุดฟิวเซอร์',
      cost: 1250.5,
    });
  });
});
