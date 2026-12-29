/** Reads BRAdmin device lists (CSV or XML) and stores their page counts. */
import { XMLParser } from 'fast-xml-parser';

import { newCode } from './codes';
import { db, type Tx } from './db';
import { UserError } from './errors';

export interface Device {
  serial: string;
  node: string | null;
  model: string | null;
  location: string | null;
  /** null when the file has no page count for this machine. */
  total: number | null;
  bw: number;
  color: number;
}

const text = (value: unknown) => {
  const s = String(value ?? '').replace(/[\u0000-\u001f\u007f\ufeff]/g, '').trim();
  return s === '' ? null : s.slice(0, 191);
};
const count = (value: unknown) => {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits === '' || Number(digits) > 2_000_000_000 ? null : Number(digits);
};

/** Colour printers report both counters. Others report only a total, which counts as black-and-white. */
function pages(total: number | null, color: number | null, mono: number | null) {
  const all = total ?? (color !== null && mono !== null ? color + mono : null);
  const inColor = color ?? 0;
  return { total: all, color: inColor, bw: mono ?? Math.max((all ?? 0) - inColor, 0) };
}

function csvRow(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted;
    } else if (ch === ',' && !quoted) {
      cells.push(cell);
      cell = '';
    } else cell += ch;
  }
  return [...cells, cell];
}

export function parseCsv(content: string): Device[] {
  const [head, ...rows] = content.split(/\r?\n/).filter((line) => line.trim() !== '');
  const names = csvRow(head ?? '').map((name) => text(name)?.toLowerCase());
  const at = (cells: string[], name: string) => cells[names.indexOf(name)];
  return rows.flatMap((row) => {
    const cells = csvRow(row);
    const serial = text(at(cells, 'serial number'));
    if (!serial) return [];
    return [{
      serial, node: text(at(cells, 'node name')), model: text(at(cells, 'model name')), location: text(at(cells, 'location')),
      ...pages(count(at(cells, 'total page count')), count(at(cells, 'color page count')), count(at(cells, 'monochrome page count'))),
    }];
  });
}

/** XML exports differ between versions, so fields are found by what their name contains. */
export function parseXml(content: string): Device[] {
  let root: unknown;
  try {
    root = new XMLParser({ ignoreAttributes: false, parseTagValue: false }).parse(content);
  } catch {
    throw new UserError('อ่านไฟล์ XML นี้ไม่ได้');
  }
  const devices: Device[] = [];
  const visit = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== 'object') return;
    const fields = Object.entries(node)
      .filter(([, value]) => typeof value !== 'object')
      .map(([key, value]) => [key.toLowerCase().replace(/[^a-z0-9]/g, ''), value] as const);
    const find = (names: string[], not: string[] = []) =>
      fields.find(([key]) => names.some((n) => key.includes(n)) && !not.some((n) => key.includes(n)))?.[1];
    const serial = text(find(['serial', 'machineid']));
    if (serial) {
      devices.push({
        serial, node: text(find(['nodename', 'hostname'])), model: text(find(['model', 'product'])), location: text(find(['location'])),
        ...pages(
          count(find(['totalpage', 'pagecount', 'pages'], ['color', 'colour', 'mono', 'blackwhite', 'bw'])),
          count(find(['colorpage', 'colourpage'])),
          count(find(['monochromepage', 'monopage', 'blackwhitepage', 'bwpage'])),
        ),
      });
    }
    Object.values(node).forEach(visit);
  };
  visit(root);
  return devices;
}

/** UTF-16 with a mark, UTF-8, or the Thai Windows code page. */
export function decode(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-874').decode(bytes);
  }
}

export function parseBradmin(content: string): Device[] {
  const devices = content.trimStart().startsWith('<') ? parseXml(content) : parseCsv(content);
  if (devices.length === 0) throw new UserError('ไม่พบเครื่องที่มี Serial Number ในไฟล์นี้ ตรวจว่าเป็นไฟล์ที่ส่งออกจาก BRAdmin');
  // A serial listed twice: the last row wins.
  return [...new Map(devices.map((d) => [d.serial, d])).values()];
}

/** What the import would do, without writing. */
export async function previewImport(devices: Device[]) {
  const assets = await db.asset.findMany({
    where: { serial: { in: devices.map((d) => d.serial) } },
    select: { serial: true, tag: true, model: true, readings: { orderBy: [{ readAt: 'desc' }, { id: 'desc' }], take: 1 } },
  });
  // MySQL compares text without case, so the map must too.
  const known = new Map(assets.map((a) => [a.serial.toLowerCase(), a]));
  return devices.map((d) => {
    const asset = known.get(d.serial.toLowerCase());
    const last = asset?.readings[0];
    const previous = last ? last.bw + last.color : null;
    return {
      serial: d.serial, tag: asset?.tag ?? d.node, model: asset?.model ?? d.model, total: d.total, previous,
      isNew: !asset, isLower: d.total !== null && previous !== null && d.total < previous,
    };
  });
}

/** Unknown serials become machines that wait for review. Known ones only get their empty fields filled. */
export async function runImport(tx: Tx, devices: Device[], filename: string, readAt: Date, userId: number) {
  const [assets, locations, tags] = await Promise.all([
    tx.asset.findMany({ where: { serial: { in: devices.map((d) => d.serial) } } }),
    tx.location.findMany(),
    tx.asset.findMany({ where: { tag: { in: devices.flatMap((d) => d.node ?? []) } }, select: { tag: true } }),
  ]);
  const known = new Map(assets.map((a) => [a.serial.toLowerCase(), a]));
  const places = new Map(locations.map((l) => [l.name.toLowerCase(), l.id]));
  const usedTags = new Set(tags.map((a) => a.tag?.toLowerCase()));
  // Two machines can share a node name; only the first one gets it as its tag.
  const freeTag = (node: string | null) => {
    if (!node || usedTags.has(node.toLowerCase())) return null;
    usedTags.add(node.toLowerCase());
    return node;
  };

  const readings: { assetId: number; bw: number; color: number; readAt: Date; source: string; userId: number }[] = [];
  for (const d of devices) {
    let locationId = d.location ? places.get(d.location.toLowerCase()) ?? null : null;
    if (d.location && !locationId) {
      locationId = (await tx.location.create({ data: { name: d.location } })).id;
      places.set(d.location.toLowerCase(), locationId);
    }
    let asset = known.get(d.serial.toLowerCase());
    if (asset) {
      const data = {
        ...(asset.type !== 'PRINTER' && { type: 'PRINTER' }), // BRAdmin only lists printers
        ...(!asset.model && d.model && { model: d.model }),
        ...(!asset.locationId && locationId && { locationId }),
        ...(!asset.tag && d.node && { tag: freeTag(d.node) }),
      };
      if (Object.keys(data).length > 0) await tx.asset.update({ where: { id: asset.id }, data });
    } else {
      asset = await tx.asset.create({
        data: {
          serial: d.serial, tag: freeTag(d.node), type: 'PRINTER', model: d.model, locationId,
          status: 'PENDING', publicCode: newCode(), addedById: userId,
        },
      });
    }
    if (d.total !== null) readings.push({ assetId: asset.id, bw: d.bw, color: d.color, readAt, source: 'BRADMIN', userId });
  }
  await tx.meterReading.createMany({ data: readings });
  const created = devices.length - assets.length;
  await tx.importLog.create({ data: { filename: filename.slice(0, 191), matched: assets.length, created, userId } });
  return { matched: assets.length, created };
}
