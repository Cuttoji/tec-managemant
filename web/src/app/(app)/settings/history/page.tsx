import type { Metadata } from 'next';

import { ASSET_STATUS, ASSET_TYPES } from '@/lib/assets';
import { AUDIT_FIELDS, AUDIT_TARGETS, type AuditTarget, type Change } from '@/lib/audit';
import { requireUser } from '@/lib/auth';
import { showDay, showTime } from '@/lib/dates';
import { db } from '@/lib/db';
import { jobNo, PAYMENT, QUOTE, STATUS, WARRANTY } from '@/lib/repairs';
import { CLAIM_STATUS, PART_KINDS } from '@/lib/stock';
import { oneOf, pageFrom, type SearchParams } from '@/lib/urls';
import { Empty, PAGE_SIZE, PageHead, Pager } from '@/ui/parts';

import { SettingsTabs } from '../tabs';

export const metadata: Metadata = { title: 'ประวัติการแก้ไข' };

const CLAIM_WORDS: Record<string, string> = CLAIM_STATUS;
const WORDS: Record<string, string> = {
  ...ASSET_STATUS, ...ASSET_TYPES, ...STATUS, ...PAYMENT, ...QUOTE, ...WARRANTY, ...PART_KINDS, ADMIN: 'ผู้ดูแล', TECHNICIAN: 'ช่าง',
};

const show = (value: unknown, words: Record<string, string>): string => {
  if (value === null || value === '') return 'ว่าง';
  if (typeof value === 'boolean') return value ? 'ใช่' : 'ไม่';
  if (Array.isArray(value)) {
    return value[0]?.description
      ? value.map((i) => `${i.description} ${i.qty} × ${i.unitPrice}`).join(', ')
      : `${value.length} รายการ`;
  }
  const text = String(value);
  return words[text] ?? (/^\d{4}-\d\d-\d\dT/.test(text) ? showDay(new Date(text)) : text);
};

export default async function HistoryPage({ searchParams }: { searchParams: SearchParams }) {
  await requireUser('admin');
  const query = await searchParams;
  const target = oneOf(query.target, AUDIT_TARGETS);
  const page = pageFrom(query.page);
  const where = { targetType: target };
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { id: 'desc' }, take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE, include: { user: { select: { name: true } } } }),
    db.auditLog.count({ where }),
  ]);
  return (
    <>
      <PageHead title="ตั้งค่า" />
      <SettingsTabs current="history" />
      <form className="mb-4 flex gap-2">
        <select name="target" defaultValue={target ?? ''} aria-label="เรื่อง" className="input w-auto">
          <option value="">ทุกเรื่อง</option>
          {Object.entries(AUDIT_TARGETS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button className="btn">ดู</button>
      </form>
      {rows.length === 0 ? <Empty>ยังไม่มีประวัติในเรื่องนี้</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>เวลา</th><th>ใคร</th><th>ทำอะไร</th><th>เปลี่ยนจากเดิม</th></tr></thead>
            <tbody>
              {rows.map((row) => {
                const words = row.targetType === 'claim' ? CLAIM_WORDS : WORDS;
                return (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap">{showTime(row.createdAt)}</td>
                    <td>{row.user?.name ?? 'ลูกค้า'}</td>
                    <td>
                      {row.action}
                      <span className="note block">
                        {AUDIT_TARGETS[row.targetType as AuditTarget]} {row.targetId ? (row.targetType === 'repair' ? jobNo(row.targetId) : `#${row.targetId}`) : ''}
                      </span>
                    </td>
                    <td className="max-w-md break-words">
                      {(JSON.parse(row.changes ?? '[]') as Change[]).map((c) => (
                        <span key={c.field} className="block"><span className="text-faint">{AUDIT_FIELDS[c.field] ?? c.field}</span> {c.from === null ? '' : `${show(c.from, words)} เป็น `}{show(c.to, words)}</span>
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pager path="/settings/history" params={{ target }} page={page} total={total} />
    </>
  );
}
