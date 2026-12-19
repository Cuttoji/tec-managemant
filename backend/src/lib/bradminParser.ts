/**
 * bradminParser.ts — BRAdmin XML heuristic parser
 * Ported from express-app/src/services/bradminParser.js
 */
import { XMLParser } from 'fast-xml-parser';

const KEY_MAP: Record<string, string[]> = {
  serial:   ['serial', 'serialnumber', 'sn', 'machineid'],
  pages:    ['totalpagecount', 'totalpages', 'totalpage', 'total', 'pagecount', 'pages', 'page'],
  pagesColor: ['colorpagecount', 'colourpagecount', 'colorpages', 'colourpages', 'colorpage', 'colourpage'],
  pagesBw:    ['monochromepagecount', 'monochromepages', 'monochromepage', 'monopagecount', 'monopages', 'blackwhitepagecount', 'bwpagecount', 'bwpages'],
  ip:       ['ip', 'ipaddress', 'ipaddr', 'ip_address'],
  model:    ['model', 'product', 'device', 'modelname', 'devicename'],
  mac:      ['mac', 'macaddress', 'mac_address'],
  hostname: ['hostname', 'host', 'name'],
};

/** Keys that identify a colour / monochrome counter, never the total. */
const NON_TOTAL_KEYS = ['color', 'colour', 'mono', 'blackwhite', 'bw'];

function normKey(k: string) {
  return String(k ?? '').replace(/[^a-z0-9]/gi, '').toLowerCase();
}

function findValueByPatterns(
  obj: Record<string, any>,
  patterns: string[],
  exclude: string[] = [],
): string | null {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    const nk = normKey(k);
    if (exclude.some((e) => nk.includes(e))) continue;
    for (const p of patterns) {
      if (nk.includes(p)) {
        const v = obj[k];
        if (v === undefined || v === null || typeof v === 'object') continue;
        return String(v).trim();
      }
    }
  }
  return null;
}

function toCount(raw: string | null): number | null {
  if (!raw) return null;
  const digits = String(raw).replace(/[^0-9]/g, '');
  if (digits === '') return null;
  const n = Number(digits);
  return Number.isNaN(n) ? null : n;
}

function extractDevice(obj: Record<string, any>) {
  const device: Record<string, any> = {};
  device.serial   = findValueByPatterns(obj, KEY_MAP.serial)   ?? null;
  device.model    = findValueByPatterns(obj, KEY_MAP.model)    ?? null;
  device.ip       = findValueByPatterns(obj, KEY_MAP.ip)       ?? null;
  device.mac      = findValueByPatterns(obj, KEY_MAP.mac)      ?? null;
  device.hostname = findValueByPatterns(obj, KEY_MAP.hostname) ?? null;

  // Total must ignore colour/mono keys (e.g. `ColorPageCount` also contains "pagecount").
  device.pages      = toCount(findValueByPatterns(obj, KEY_MAP.pages, NON_TOTAL_KEYS));
  device.pagesColor = toCount(findValueByPatterns(obj, KEY_MAP.pagesColor));
  device.pagesBw    = toCount(findValueByPatterns(obj, KEY_MAP.pagesBw))
    ?? (device.pagesColor != null && device.pages != null
      ? device.pages - device.pagesColor
      : device.pages);
  return device;
}

function collectDevices(node: any): any[] {
  const found: any[] = [];
  function recurse(o: any) {
    if (!o) return;
    if (Array.isArray(o)) { o.forEach(recurse); return; }
    if (typeof o !== 'object') return;
    const candidate = extractDevice(o);
    if (candidate.serial || candidate.ip || candidate.model) {
      found.push({ ...candidate, raw: o });
    }
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (Array.isArray(v)) v.forEach(recurse);
      else if (v && typeof v === 'object') recurse(v);
    }
  }
  recurse(node);
  return found;
}

export function parseBrAdminXml(xmlText: string) {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
  let parsed: any;
  try {
    parsed = parser.parse(xmlText);
  } catch (err: any) {
    throw new Error('Invalid XML: ' + err.message);
  }
  const devices = collectDevices(parsed);
  return {
    mappingImplemented: false,
    message: 'Heuristic extraction complete.',
    devices,
    parsed,
  };
}
