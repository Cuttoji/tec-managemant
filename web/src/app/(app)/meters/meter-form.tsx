'use client';

import Link from 'next/link';
import * as React from 'react';

import { num } from '@/lib/format';
import { ActionForm, FieldError, Submit } from '@/ui/form';

import { saveMeters } from './actions';

interface Reading { bw: number; color: number }
export interface MeterRow { id: number; name: string; serial: string; place: string; previous: Reading | null; current: Reading | null }
type Cell = 'bw' | 'color';

const digits = (text: string) => text.replace(/[^\d]/g, '');

export function MeterForm({ month, rows, locked }: { month: string; rows: MeterRow[]; locked: boolean }) {
  const [typed, setTyped] = React.useState<Record<string, string>>({});
  const value = (row: MeterRow, cell: Cell) => typed[`${row.id}-${cell}`] ?? row.current?.[cell].toString() ?? '';
  // Machines whose colour counter has never moved need no colour number.
  const changed = rows.filter((row) => value(row, 'bw') !== '' && (
    Number(value(row, 'bw')) !== row.current?.bw || Number(value(row, 'color') || 0) !== row.current?.color
  ));

  React.useEffect(() => {
    if (changed.length === 0) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed.length]);

  /** A block copied from Excel fills down from the box it is pasted in. */
  function paste(event: React.ClipboardEvent, start: number, cell: Cell) {
    const text = event.clipboardData.getData('text').replace(/\r?\n$/, '');
    if (!/[\t\n]/.test(text)) return;
    event.preventDefault();
    const next = { ...typed };
    text.split(/\r?\n/).forEach((line, i) => {
      const row = rows[start + i];
      if (!row) return;
      const [first, second] = line.split('\t');
      if (digits(first)) next[`${row.id}-${cell}`] = digits(first);
      if (cell === 'bw' && second !== undefined && digits(second)) next[`${row.id}-color`] = digits(second);
    });
    setTyped(next);
  }

  const box = (row: MeterRow, index: number, cell: Cell, label: string) => (
    <label className="block">
      <span className="note sm:sr-only">{label}</span>
      <input
        className="input text-right tabular-nums" inputMode="numeric" autoComplete="off" disabled={locked} maxLength={13}
        aria-label={`${label} ${row.name} ${row.serial}`}
        required={cell === 'color' && value(row, 'bw') !== '' && (row.previous?.color ?? 0) > 0}
        value={value(row, cell)} onPaste={(event) => paste(event, index, cell)}
        onChange={(event) => setTyped({ ...typed, [`${row.id}-${cell}`]: digits(event.target.value) })}
      />
    </label>
  );

  return (
    <ActionForm action={saveMeters} className="">
      <input type="hidden" name="month" value={month} />
      <input
        type="hidden" name="readings"
        value={JSON.stringify(changed.map((row) => ({ assetId: row.id, bw: Number(value(row, 'bw')), color: Number(value(row, 'color') || 0) })))}
      />
      <ul className="mt-3 divide-y rounded-lg border bg-paper">
        <li aria-hidden className="hidden grid-cols-[1fr_8rem_8.5rem_8.5rem_7rem] gap-3 bg-desk/60 px-3 py-2 text-sm font-semibold sm:grid">
          <span>เครื่อง</span><span className="text-right">ครั้งก่อน</span><span className="text-right">ขาวดำ</span><span className="text-right">สี</span><span className="text-right">พิมพ์ไป</span>
        </li>
        {rows.map((row, index) => {
          const filled = value(row, 'bw') !== '';
          const total = Number(value(row, 'bw')) + Number(value(row, 'color') || 0);
          const used = filled && row.previous ? total - row.previous.bw - row.previous.color : null;
          return (
            <li key={row.id} className="grid grid-cols-2 items-center gap-x-3 gap-y-1 px-3 py-2 sm:grid-cols-[1fr_8rem_8.5rem_8.5rem_7rem]">
              <div className="col-span-full sm:col-span-1">
                <Link className="link font-medium" href={`/assets/${row.id}`}>{row.name}</Link> <span className="inline-block">{row.serial}</span>
                {row.place ? <span className="note block">{row.place}</span> : null}
              </div>
              <div className="note col-span-full tabular-nums sm:col-span-1 sm:text-right">
                <span className="sm:hidden">ครั้งก่อน </span>
                {row.previous ? <>{num(row.previous.bw)}{row.previous.color > 0 ? ` / สี ${num(row.previous.color)}` : ''}</> : 'ไม่มี'}
              </div>
              {box(row, index, 'bw', 'ขาวดำ')}
              {box(row, index, 'color', 'สี')}
              <div className={`col-span-full text-sm tabular-nums sm:col-span-1 sm:text-right ${used !== null && used < 0 ? 'text-danger' : ''}`}>
                {used === null ? (filled ? <span className="note">ไม่มีเลขก่อนหน้า</span> : null) : used < 0 ? 'น้อยกว่าครั้งก่อน' : <><span className="sm:hidden">พิมพ์ไป </span>{num(used)} หน้า</>}
              </div>
              <div className="col-span-full empty:hidden"><FieldError name={String(row.id)} /></div>
            </li>
          );
        })}
      </ul>
      {locked ? null : (
        <div className="sticky bottom-0 mt-3 flex items-center justify-end gap-4 border-t bg-desk py-3">
          <span className="note">{changed.length > 0 ? `กรอกแล้วยังไม่บันทึก ${num(changed.length)} เครื่อง` : 'ยังไม่มีเลขที่เปลี่ยน'}</span>
          <Submit disabled={changed.length === 0}>บันทึกเลขมิเตอร์</Submit>
        </div>
      )}
    </ActionForm>
  );
}
