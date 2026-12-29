import { z } from 'zod';

import { parseDay } from './dates';

/** Form fields arrive as text. Each helper turns one into the value the database keeps. */
const blank = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? undefined : value);
const optional = <T extends z.ZodType>(type: T) => z.preprocess(blank, type.optional()).transform((v) => v ?? null);
const required = <T extends z.ZodType>(type: T) => z.preprocess(blank, type);

const id = z.coerce.number({ error: 'กรุณาเลือก' }).int().positive('กรุณาเลือก');
const day = z.string({ error: 'กรุณาใส่วันที่' }).refine(
  (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(parseDay(v).getTime()), 'วันที่ไม่ถูกต้อง',
).transform(parseDay);
const count = (min: number, max: number) =>
  z.coerce.number({ error: 'กรุณาใส่ตัวเลข' }).int('ต้องเป็นจำนวนเต็ม').min(min, `ต้องไม่น้อยกว่า ${min}`).max(max, `ต้องไม่เกิน ${max}`);
/** Kept as text, so no amount passes through a float on its way to the database. */
const amount = (decimals: number) =>
  z.string({ error: 'กรุณาใส่จำนวนเงิน' }).trim().transform((v) => v.replaceAll(',', ''))
    .refine((v) => new RegExp(`^\\d{1,8}(\\.\\d{1,${decimals}})?$`).test(v), `ใส่ตัวเลข ทศนิยมไม่เกิน ${decimals} ตำแหน่ง`);

export const f = {
  id: required(id),
  optId: optional(id),
  text: (max = 191) => required(z.string({ error: 'กรุณากรอก' }).trim().max(max, `ไม่เกิน ${max} ตัวอักษร`)),
  optText: (max = 191) => optional(z.string().trim().max(max, `ไม่เกิน ${max} ตัวอักษร`)),
  email: required(z.string({ error: 'กรุณากรอก' }).trim().pipe(z.email('อีเมลไม่ถูกต้อง'))),
  day: required(day),
  optDay: optional(day),
  count: (min = 0, max = 100_000_000) => required(count(min, max)),
  optCount: (min = 0, max = 100_000_000) => optional(count(min, max)),
  money: (decimals = 2) => required(amount(decimals)),
  optMoney: (decimals = 2) => optional(amount(decimals)),
  check: z.preprocess((v) => v === 'on' || v === 'true', z.boolean()),
  json: <T extends z.ZodType>(type: T) => z.preprocess((v) => {
    try { return JSON.parse(String(v)); } catch { return undefined; }
  }, type),
};
