import type { ContractRate } from '@prisma/client';

import { addDays } from './dates';
import type { Tx } from './db';
import { UserError } from './errors';

type Period = Pick<ContractRate, 'startDate' | 'endDate'>;

/** Do two periods share a day? No end date means it never ends. */
export const overlaps = (a: Period, b: Period) =>
  (!b.endDate || a.startDate <= b.endDate) && (!a.endDate || b.startDate <= a.endDate);

/** A price without an end stops the day before a newer one starts. Any other overlap is refused. */
export async function addRateTo(
  tx: Tx, input: Period & { contractId: number; priceBw: string; priceColor: string; monthlyRent: string },
) {
  // Two prices added at once must not both pass the overlap check.
  await tx.$queryRaw`SELECT id FROM Contract WHERE id = ${input.contractId} FOR UPDATE`;
  const rates = await tx.contractRate.findMany({ where: { contractId: input.contractId } });
  const open = rates.find((r) => !r.endDate && r.startDate < input.startDate);
  if (rates.some((r) => r !== open && overlaps(r, input))) {
    const message = 'ช่วงวันที่ทับกับราคาที่ตั้งไว้แล้ว';
    throw new UserError(message, { startDate: message });
  }
  if (open) await tx.contractRate.update({ where: { id: open.id }, data: { endDate: addDays(input.startDate, -1) } });
  return tx.contractRate.create({ data: input });
}
