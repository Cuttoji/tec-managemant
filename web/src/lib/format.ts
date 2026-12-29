export const num = (value: number) => value.toLocaleString('th-TH');
export const baht = (value: number | string | { toString(): string }) =>
  Number(value).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** A price per page can have four decimals. */
export const rate = (value: number | string | { toString(): string }) =>
  Number(value).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
