import { execSync } from 'node:child_process';

/** Starts every run with an empty test database. */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return console.warn('TEST_DATABASE_URL is not set: the database tests are skipped.');
  execSync('npx prisma migrate reset --force --skip-seed --skip-generate', { env: { ...process.env, DATABASE_URL: url }, stdio: 'pipe' });
}
