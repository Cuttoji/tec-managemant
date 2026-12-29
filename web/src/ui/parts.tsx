import Link from 'next/link';
import type * as React from 'react';

import { num } from '@/lib/format';
import { STATUS, statusLabel, type Status } from '@/lib/repairs';
import { withParams } from '@/lib/urls';

export function PageHead({ title, note, children }: { title: React.ReactNode; note?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div><h1>{title}</h1>{note ? <p className="note">{note}</p> : null}</div>
      {children ? <div className="no-print flex flex-wrap gap-2">{children}</div> : null}
    </header>
  );
}

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-lg border border-dashed border-[#9aa8b5] px-4 py-8 text-center text-faint">{children}</p>
);

const INK: Record<Status, string> = {
  REQUESTED: 'bg-magenta-ink', REPAIRING: 'bg-cyan-ink', WAIT_PRICE: 'bg-yellow-ink', WAIT_PARTS: 'bg-yellow-ink',
  CLAIMING: 'bg-yellow-ink', REVIEW: 'bg-magenta-ink', READY: 'bg-green-ink', CLOSED: 'bg-ink', REFUSED: 'bg-faint',
};

export const StatusMark = ({ job, className = '' }: { job: { status: string; onSite: boolean }; className?: string }) => (
  <span className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${className}`}>
    <span aria-hidden className={`size-2.5 rounded-full ${INK[job.status as Status]}`} />
    {statusLabel(job)}
  </span>
);

export const statusText = (status: string | null) => STATUS[status as Status] ?? status;

export function Fact({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <div className={wide ? 'sm:col-span-full' : undefined}><dt>{label}</dt><dd>{children || '-'}</dd></div>;
}

export function Tabs({ items, current }: { items: { key: string; label: string; href: string; count?: number }[]; current: string }) {
  return (
    <nav className="no-print mb-4 flex gap-1 overflow-x-auto overflow-y-hidden border-b" aria-label="มุมมอง">
      {items.map((item) => (
        <Link
          key={item.key} href={item.href} aria-current={item.key === current ? 'page' : undefined}
          className="-mb-px border-b-3 border-transparent px-3 py-2 text-sm font-medium whitespace-nowrap text-faint hover:text-ink aria-[current=page]:border-brand aria-[current=page]:text-ink"
        >
          {item.label}{item.count !== undefined ? <span className="ml-1.5 tabular-nums">{num(item.count)}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

/** A plain GET form, so a barcode scanner that types and presses Enter works as is. */
export function Search({ q, placeholder, keep = {}, autoFocus, children }: {
  q: string; placeholder: string; keep?: Record<string, string | undefined>; autoFocus?: boolean; children?: React.ReactNode;
}) {
  return (
    <form role="search" className="no-print mb-4 flex flex-wrap gap-2">
      {Object.entries(keep).map(([name, value]) => (value ? <input key={name} type="hidden" name={name} value={value} /> : null))}
      <input
        type="search" name="q" defaultValue={q} key={q} placeholder={placeholder} aria-label={placeholder}
        autoFocus={autoFocus} className="input max-w-md min-w-52 flex-1"
      />
      {children}
      <button className="btn">ค้นหา</button>
    </form>
  );
}

export const PAGE_SIZE = 50;

export function Pager({ path, params, page, total }: {
  path: string; params: Record<string, string | undefined>; page: number; total: number;
}) {
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) return null;
  const link = (to: number, text: string) => to >= 1 && to <= pages
    ? <Link className="btn btn-small" href={withParams(path, { ...params, page: to })}>{text}</Link> : null;
  return (
    <nav className="mt-4 flex items-center justify-center gap-3 text-sm" aria-label="หน้า">
      {link(page - 1, 'ก่อนหน้า')}
      <span>หน้า {num(page)} จาก {num(pages)} ({num(total)} รายการ)</span>
      {link(page + 1, 'ถัดไป')}
    </nav>
  );
}

/** Previous, chosen and next month. */
export function MonthPicker({ path, month, params = {} }: { path: string; month: string; params?: Record<string, string | undefined> }) {
  const step = (by: number) => {
    const [y, m] = month.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
  };
  return (
    <form className="no-print flex flex-wrap items-center gap-2" action={path}>
      <Link className="btn" href={withParams(path, { ...params, month: step(-1) })}>เดือนก่อน</Link>
      {Object.entries(params).map(([name, value]) => (value ? <input key={name} type="hidden" name={name} value={value} /> : null))}
      <input type="month" name="month" defaultValue={month} key={month} aria-label="เดือน" className="input w-44" />
      <button className="btn">ดู</button>
      <Link className="btn" href={withParams(path, { ...params, month: step(1) })}>เดือนถัดไป</Link>
    </form>
  );
}
