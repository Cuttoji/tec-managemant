import { describe, it, expect } from 'vitest';
import { parseBrAdminCsv } from '@/lib/bradminCsvParser';
import { parseBrAdminXml } from '@/lib/bradminParser';

describe('parseBrAdminCsv', () => {
  const csv = [
    'Serial Number,Model Name,Total Page Count,Location,IP Address,Node Name,MAC Address',
    'SN-001,Brother HL-L2350,1500,Floor 1,10.0.0.5,NODE01,AA:BB:CC:DD:EE:FF',
    'SN-002,Brother MFC,300,Floor 2,,NODE02,',
  ].join('\n');

  it('parses each data row into a device', () => {
    const { devices, parsed } = parseBrAdminCsv(csv);
    expect(parsed?.count).toBe(2);
    expect(devices[0]).toMatchObject({
      serial:   'SN-001',
      model:    'Brother HL-L2350',
      pages:    1500,
      location: 'Floor 1',
      ip:       '10.0.0.5',
      node:     'NODE01',
    });
  });

  it('leaves an empty cell as null', () => {
    const { devices } = parseBrAdminCsv(csv);
    expect(devices[1].ip).toBeNull();
  });

  it('neutralises CSV-injection in a cell (leading = + - @)', () => {
    const injected = 'Serial Number,Model Name\n=cmd|calc,x';
    const { devices } = parseBrAdminCsv(injected);
    expect(devices[0].serial).toBe("'=cmd|calc");
  });

  it('returns no devices for an empty body', () => {
    const { devices } = parseBrAdminCsv('');
    expect(devices).toEqual([]);
  });
});

describe('parseBrAdminXml', () => {
  const xml = `<?xml version="1.0"?>
    <Devices>
      <Device>
        <SerialNumber>SN-XML-1</SerialNumber>
        <ModelName>Brother HL-L2350</ModelName>
        <IPAddress>10.0.0.9</IPAddress>
        <TotalPageCount>2500</TotalPageCount>
      </Device>
    </Devices>`;

  it('heuristically extracts a device from XML', () => {
    const { devices } = parseBrAdminXml(xml);
    const d = devices.find((x: any) => x.serial === 'SN-XML-1');
    expect(d).toBeTruthy();
    expect(d.model).toBe('Brother HL-L2350');
    expect(d.ip).toBe('10.0.0.9');
    expect(d.pages).toBe(2500);
  });
});
