'use client';

import * as React from 'react';

import { baht } from '@/lib/format';
import { ITEM_KIND, repairTotals } from '@/lib/totals';
import { ActionForm, Submit } from '@/ui/form';

import { saveItems } from '../actions';

interface Item { kind: string; description: string; qty: string; unitPrice: string }

const empty = (kind: string): Item => ({ kind, description: '', qty: '1', unitPrice: '' });

export function ItemsForm({ id, vat, items }: { id: number; vat: boolean; items: Item[] }) {
  const [rows, setRows] = React.useState<Item[]>(items.length > 0 ? items : [empty('LABOR')]);
  const [withVat, setWithVat] = React.useState(vat);
  const set = (index: number, change: Partial<Item>) => setRows(rows.map((row, i) => (i === index ? { ...row, ...change } : row)));
  const filled = rows.filter((row) => row.description.trim() !== '' || row.unitPrice.trim() !== '');
  const totals = repairTotals(
    filled.map((row) => ({ qty: Number(row.qty) || 0, unitPrice: Number(row.unitPrice.replaceAll(',', '')) || 0 })), withVat,
  );
  return (
    <ActionForm action={saveItems}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="items" value={JSON.stringify(filled)} />
      <ul className="space-y-3">
        {rows.map((row, index) => (
          <li key={index} className="grid grid-cols-[6rem_1fr] gap-2 border-b pb-3 sm:grid-cols-[6rem_1fr_4.5rem_7rem_auto]">
            <select className="input" aria-label="ชนิดรายการ" value={row.kind} onChange={(e) => set(index, { kind: e.target.value })}>
              {Object.entries(ITEM_KIND).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <input className="input" aria-label="รายการ" placeholder="รายการ" maxLength={191} required value={row.description} onChange={(e) => set(index, { description: e.target.value })} />
            <input className="input" aria-label="จำนวน" inputMode="numeric" pattern="[0-9]{1,4}" required value={row.qty} onChange={(e) => set(index, { qty: e.target.value })} />
            <input className="input" aria-label="ราคาต่อหน่วย" placeholder="ราคา" inputMode="decimal" pattern="[0-9,]+(\.[0-9]{1,2})?" required value={row.unitPrice} onChange={(e) => set(index, { unitPrice: e.target.value })} />
            <button type="button" className="btn" onClick={() => setRows(rows.filter((_, i) => i !== index))}>ลบ</button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-small" onClick={() => setRows([...rows, empty('PART')])}>เพิ่มอะไหล่</button>
        <button type="button" className="btn btn-small" onClick={() => setRows([...rows, empty('LABOR')])}>เพิ่มค่าแรง</button>
      </div>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="vat" className="size-4 accent-brand" checked={withVat} onChange={(e) => setWithVat(e.target.checked)} />
        คิด VAT 7%
      </label>
      <p className="text-right">รวม <b className="text-lg tabular-nums">{baht(totals.total)}</b> บาท</p>
      <Submit>บันทึกราคา</Submit>
    </ActionForm>
  );
}
