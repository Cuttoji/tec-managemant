import type { Tx } from './db';

/**
 * Queues a LINE message in the same transaction as the event it reports. Sending happens later
 * (line.ts), so a LINE outage never blocks a repair. The key stops the same event going out twice.
 */
export async function notify(tx: Tx, key: string, text: string, path: string) {
  const url = process.env.APP_URL ? `\n${process.env.APP_URL.replace(/\/$/, '')}${path}` : '';
  await tx.notification.createMany({ data: [{ key, text: text + url }], skipDuplicates: true });
}
