import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

import { MaintenanceImagesPanel } from '@/components/maintenance/maintenance-images-panel';
import type { MaintenanceImage } from '@/lib/types';

vi.mock('@/hooks/useMaintenance', () => ({
  addMaintenanceImage: vi.fn(),
  deleteMaintenanceImage: vi.fn(),
}));

const images: MaintenanceImage[] = [{
  id: 7,
  maintenanceId: 5,
  url: 'data:image/png;base64,iVBORw0KGgo=',
  caption: 'หลังซ่อม',
  createdAt: '2026-12-17T10:00:00.000Z',
}];

describe('MaintenanceImagesPanel', () => {
  it('renders the gallery for read-only users without upload or delete controls', () => {
    render(
      <MaintenanceImagesPanel
        maintenanceId={5}
        images={images}
        canEdit={false}
        onChanged={vi.fn()}
      />,
    );

    expect(screen.getByTestId('maintenance-image-item')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'หลังซ่อม' })).toBeInTheDocument();
    expect(screen.queryByTestId('maintenance-image-upload')).not.toBeInTheDocument();
    expect(screen.queryByTestId('maintenance-image-delete-7')).not.toBeInTheDocument();
  });

  it('shows upload and delete controls for users with maintenance edit permission', () => {
    render(
      <MaintenanceImagesPanel
        maintenanceId={5}
        images={images}
        canEdit
        onChanged={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('รูปภาพ (JPG, PNG, WebP ไม่เกิน 5 MB)')).toBeInTheDocument();
    expect(screen.getByTestId('maintenance-image-upload')).toBeDisabled();
    expect(screen.getByTestId('maintenance-image-delete-7')).toBeInTheDocument();
  });
});
