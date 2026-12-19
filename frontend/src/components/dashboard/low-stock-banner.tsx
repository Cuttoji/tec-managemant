'use client';

import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';

import { useLowStock } from '@/hooks/useStock';

/**
 * แบนเนอร์เตือนวัสดุ/อะไหล่ในคลังกลางที่ต่ำกว่าเกณฑ์ (GET /api/stock/low)
 * ซ่อนตัวเองเมื่อไม่มีข้อมูล / กำลังโหลด / ผิดพลาด
 */
export function LowStockBanner() {
  const { data, isLoading, error } = useLowStock();

  if (isLoading || error) return null;

  const items = data ?? [];
  if (items.length === 0) return null;

  return (
    <div
      data-testid="low-stock-banner"
      className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-amber-900 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-medium">
            วัสดุ/อะไหล่ใกล้หมด {items.length.toLocaleString('th-TH')} รายการ
          </p>
          <ul className="list-inside list-disc space-y-0.5 text-sm">
            {items.slice(0, 5).map((item) => (
              <li key={item.partId}>
                {item.part.name} ({item.part.code}) — คงเหลือ {item.qty.toLocaleString('th-TH')}{' '}
                {item.part.unit} (ขั้นต่ำ {item.minQty.toLocaleString('th-TH')}, ขาด{' '}
                {item.shortfall.toLocaleString('th-TH')})
              </li>
            ))}
            {items.length > 5 ? <li>และอื่น ๆ อีก…</li> : null}
          </ul>
          <Link
            href="/stock"
            className="inline-block text-sm font-medium underline underline-offset-2 hover:no-underline"
          >
            ดูสต็อกทั้งหมด
          </Link>
        </div>
      </div>
    </div>
  );
}
