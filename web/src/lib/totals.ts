/** Shared with the browser, so it must not import anything from the server. */
export const ITEM_KIND = { PART: 'อะไหล่', LABOR: 'ค่าแรง' } as const;

/** Amounts in whole satang, so totals never drift. */
export function repairTotals(items: { qty: number; unitPrice: unknown }[], vat: boolean) {
  const subtotal = items.reduce((sum, i) => sum + i.qty * Math.round(Number(i.unitPrice) * 100), 0);
  const tax = vat ? Math.round(subtotal * 0.07) : 0;
  return { subtotal: subtotal / 100, tax: tax / 100, total: (subtotal + tax) / 100 };
}
