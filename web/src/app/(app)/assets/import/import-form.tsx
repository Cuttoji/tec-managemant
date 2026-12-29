'use client';

import * as React from 'react';
import { toast } from 'sonner';

import { num } from '@/lib/format';

import { importBradmin, type ImportResult } from '../actions';

/** Two steps with one file: show what would change, then store it. */
export function ImportForm({ today }: { today: string }) {
  const [form, setForm] = React.useState<FormData | null>(null);
  const [result, setResult] = React.useState<ImportResult>({});
  const [pending, start] = React.useTransition();
  const rows = result.rows;

  const send = (data: FormData) => start(async () => {
    const next = await importBradmin(data).catch((): ImportResult => ({ error: 'ติดต่อระบบไม่ได้ ลองใหม่อีกครั้ง' }));
    setResult(next);
    if (next.message) toast.success(next.message);
  });

  function confirm() {
    if (!form) return;
    form.set('confirm', 'true');
    send(form);
  }

  return (
    <div className="space-y-5">
      <form
        className="panel grid items-end gap-4 sm:grid-cols-[2fr_1fr_auto]"
        onChange={() => setResult({})}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setForm(data);
          send(data);
        }}
      >
        <label>
          <span className="mb-1 block text-sm font-medium">ไฟล์จาก BRAdmin (CSV หรือ XML)</span>
          <input type="file" name="file" accept=".csv,.xml" required className="input" />
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium">วันที่อ่านเลข</span>
          <input type="date" name="readOn" defaultValue={today} max={today} required className="input" />
        </label>
        <button className="btn btn-main" disabled={pending}>{pending ? 'กำลังอ่าน…' : 'ดูตัวอย่าง'}</button>
      </form>
      {result.error ? <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-danger">{result.error}</p> : null}
      {rows ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>
              พบ {num(rows.length)} เครื่อง เป็นเครื่องใหม่ {num(rows.filter((r) => r.isNew).length)} เครื่อง
              {rows.some((r) => r.isLower) ? <b className="text-danger"> มี {num(rows.filter((r) => r.isLower).length)} เครื่องที่เลขน้อยกว่าครั้งก่อน</b> : null}
            </p>
            <button type="button" className="btn btn-main" disabled={pending} onClick={confirm}>
              {pending ? 'กำลังนำเข้า…' : `นำเข้า ${num(rows.length)} เครื่อง`}
            </button>
          </div>
          <div className="table-wrap max-h-[60vh]">
            <table className="table">
              <thead><tr><th>Serial</th><th>รหัส</th><th>รุ่น</th><th className="num">เลขครั้งก่อน</th><th className="num">เลขในไฟล์</th><th>ผล</th></tr></thead>
              <tbody>
                {[...rows].sort((a, b) => Number(b.isLower) - Number(a.isLower) || Number(b.isNew) - Number(a.isNew)).map((r) => (
                  <tr key={r.serial}>
                    <td>{r.serial}</td><td>{r.tag ?? '-'}</td><td>{r.model ?? '-'}</td>
                    <td className="num">{r.previous === null ? '-' : num(r.previous)}</td>
                    <td className="num">{r.total === null ? 'ไม่มีเลข' : num(r.total)}</td>
                    <td className={r.isLower ? 'text-danger' : undefined}>
                      {r.isLower ? 'เลขน้อยกว่าครั้งก่อน' : r.isNew ? 'เครื่องใหม่ รอตรวจสอบ' : 'พบในทะเบียน'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  );
}
