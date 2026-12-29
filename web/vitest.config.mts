import path from 'node:path';

import { defineConfig } from 'vitest/config';

// Database tests run only when TEST_DATABASE_URL names a database that ends in "_test". They empty it.
const url = process.env.TEST_DATABASE_URL ?? '';
if (url && !/_test(\?|$)/.test(url)) throw new Error('TEST_DATABASE_URL must name a database that ends in "_test"');

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    env: { DATABASE_URL: url || 'mysql://not-set', TEST_DATABASE_URL: url, APP_URL: '', LINE_CHANNEL_TOKEN: '', LINE_CHANNEL_SECRET: '' },
    globalSetup: './tests/setup.ts',
    fileParallelism: false, // the database tests share one database
  },
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src'), 'server-only': path.resolve(import.meta.dirname, 'tests/empty.ts') },
  },
});
