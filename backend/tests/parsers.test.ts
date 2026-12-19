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

  // Mirrors the real BRAdmin export: colour printers carry `Color Page Count` +
  // `Monochrome Page Count` (Color + Mono = Total); mono printers only report Total.
  describe('colour and monochrome page counts', () => {
    const colourCsv = [
      'Serial Number,Model Name,Total Page Count,Color Page Count,Monochrome Page Count',
      'SN-C1,Brother MFC-L3750CDW,10000,3000,7000',
      'SN-B1,Brother HL-L2370DN,5000,,',
    ].join('\n');

    it('reads Color Page Count and Monochrome Page Count for a colour device', () => {
      const { devices } = parseBrAdminCsv(colourCsv);
      expect(devices[0]).toMatchObject({ pages: 10000, pagesColor: 3000, pagesBw: 7000 });
    });

    it('treats a Total-only device as all black/white (pagesColor null)', () => {
      const { devices } = parseBrAdminCsv(colourCsv);
      expect(devices[1].pages).toBe(5000);
      expect(devices[1].pagesColor).toBeNull();
      expect(devices[1].pagesBw).toBe(5000);
    });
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
    expect(d.pagesColor).toBeNull();
    expect(d.pagesBw).toBe(2500);
  });

  it('separates colour and monochrome counters without mis-reading Total', () => {
    const colourXml = `<?xml version="1.0"?>
      <Devices>
        <Device>
          <SerialNumber>SN-XML-2</SerialNumber>
          <TotalPageCount>10000</TotalPageCount>
          <ColorPageCount>3000</ColorPageCount>
          <MonochromePageCount>7000</MonochromePageCount>
        </Device>
      </Devices>`;
    const { devices } = parseBrAdminXml(colourXml);
    const d = devices.find((x: any) => x.serial === 'SN-XML-2');
    expect(d.pages).toBe(10000);
    expect(d.pagesColor).toBe(3000);
    expect(d.pagesBw).toBe(7000);
  });
});
