/** Every ten minutes: queue the daily list of late jobs and send waiting LINE messages. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { queueLateJobs, sendPending } = await import('@/lib/line');
  const tick = () => queueLateJobs().then(sendPending).catch((error) => console.error('LINE:', error));
  setInterval(tick, 10 * 60_000).unref();
}
