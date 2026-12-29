import { PrismaClient } from '@prisma/client';

const globalForDb = globalThis as unknown as { db?: PrismaClient };

export const db = globalForDb.db ?? new PrismaClient();
// Next reloads modules in development; keep one connection pool.
if (process.env.NODE_ENV !== 'production') globalForDb.db = db;

export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
