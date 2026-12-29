import 'server-only';

import { db } from './db';

/** Choices for the select boxes. */
export const technicians = async () =>
  (await db.user.findMany({ where: { isActive: true }, orderBy: { name: 'asc' }, select: { id: true, name: true } }))
    .map((u) => [u.id, u.name] as const);

export const customers = async () =>
  (await db.customer.findMany({ where: { isActive: true }, orderBy: { name: 'asc' }, select: { id: true, name: true } }))
    .map((c) => [c.id, c.name] as const);

export const locations = async () =>
  (await db.location.findMany({ orderBy: { name: 'asc' }, include: { customer: { select: { name: true } } } }))
    .map((l) => [l.id, l.customer ? `${l.customer.name}: ${l.name}` : l.name] as const);

export const contracts = async () =>
  (await db.contract.findMany({ orderBy: [{ customer: { name: 'asc' } }, { startDate: 'desc' }], include: { customer: { select: { name: true } } } }))
    .map((c) => [c.id, `${c.customer.name}: ${c.name}`] as const);
