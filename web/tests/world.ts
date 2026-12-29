/** Helpers for the tests that use a real database. */
import { expect } from 'vitest';

import { moveRepair } from '@/app/(app)/repairs/actions';
import { newCode } from '@/lib/codes';
import { thaiDay } from '@/lib/dates';
import { db } from '@/lib/db';

export const form = (values: Record<string, unknown>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined) continue;
    data.set(key, value instanceof Blob ? value : typeof value === 'object' ? JSON.stringify(value) : String(value));
  }
  return data;
};

/** An action that opens a page "redirects" by throwing. Returns the id in that address. */
export async function opened(run: Promise<unknown>): Promise<number> {
  const outcome = await run.catch((error: Error) => error.message);
  expect(outcome).toMatch(/^redirect \/.*\d+$/);
  return Number(/(\d+)$/.exec(outcome as string)![1]);
}

let count = Date.now() % 1e9; // the files share a database
export const next = () => ++count;

export const person = (role: string) => {
  const name = `u${next()}`;
  return db.user.create({ data: { email: `${name}@x.y`, name, passwordHash: 'x', role } });
};
export const machine = (extra = {}) => db.asset.create({ data: { serial: `S${next()}`, type: 'PRINTER', publicCode: newCode(), ...extra } });

export const intake = (assetId: number, extra = {}) => form({
  assetId, contactName: 'สมชาย', symptom: 'กระดาษติด', warranty: 'EXPIRED', quoteMode: 'CALL', dueDate: thaiDay(), ...extra,
});
export const step = (id: number, name: string, extra = {}) => moveRepair(form({ id, step: name, ...extra }));
export const job = (id: number) => db.repairJob.findUniqueOrThrow({ where: { id } });
