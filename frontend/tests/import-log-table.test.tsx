import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { ImportLogTable, parsedDeviceCount } from '@/components/import/import-log-table';
import type { ImportLog } from '@/lib/types';

function makeLog(overrides: Partial<ImportLog> = {}): ImportLog {
  return {
    id: 1,
    filename: 'bradmin_1.csv',
    filePath: '/imports/bradmin_1.csv',
    parsed: JSON.stringify({ devices: [{ serial: 'A1' }, { serial: 'A2' }] }),
    unmatchedCount: 0,
    createdBy: 1,
    createdAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('parsedDeviceCount', () => {
  it('คืนจำนวนอุปกรณ์จาก JSON ที่ถูกต้อง', () => {
    expect(parsedDeviceCount(JSON.stringify({ devices: [{}, {}, {}] }))).toBe(3);
  });

  it('คืน 0 เมื่อ parsed เป็น null หรือว่าง', () => {
    expect(parsedDeviceCount(null)).toBe(0);
    expect(parsedDeviceCount('')).toBe(0);
  });

  it('คืน 0 เมื่อ parsed เป็น JSON ที่ไม่ถูกต้อง', () => {
    expect(parsedDeviceCount('{not-json')).toBe(0);
  });

  it('คืน 0 เมื่อไม่มีฟิลด์ devices', () => {
    expect(parsedDeviceCount(JSON.stringify({ devices: null }))).toBe(0);
  });
});

describe('ImportLogTable', () => {
  it('แสดงหัวคอลัมน์ครบถ้วนตามสัญญา', () => {
    render(<ImportLogTable logs={[makeLog()]} />);

    for (const header of ['ไฟล์', 'อุปกรณ์ที่พบ', 'จับคู่ไม่ได้', 'วันที่นำเข้า']) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }
  });

  it('แสดงหนึ่งแถวต่อหนึ่ง log พร้อมชื่อไฟล์และจำนวนอุปกรณ์จาก parsed', () => {
    render(
      <ImportLogTable
        logs={[
          makeLog({ id: 1, filename: 'bradmin_a.csv', unmatchedCount: 2 }),
          makeLog({ id: 2, filename: 'bradmin_b.xml', parsed: JSON.stringify({ devices: [{}] }) }),
        ]}
      />,
    );

    expect(screen.getAllByTestId('import-log-row')).toHaveLength(2);
    expect(screen.getByText('bradmin_a.csv')).toBeInTheDocument();
    expect(screen.getByText('bradmin_b.xml')).toBeInTheDocument();
    // แถวแรก parsed 2 อุปกรณ์ (อุปกรณ์ที่พบ) และ unmatchedCount 2
    expect(screen.getAllByText('2')).toHaveLength(2);
  });

  it('ไม่แสดงแถวใดเลยเมื่อ logs ว่าง', () => {
    render(<ImportLogTable logs={[]} />);

    expect(screen.queryAllByTestId('import-log-row')).toHaveLength(0);
    expect(screen.getByTestId('import-log-table')).toBeInTheDocument();
  });
});
