import path from 'node:path';

import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: process.env.DOCKER_BUILD === '1' ? 'standalone' : undefined,
  turbopack: { root: path.resolve(import.meta.dirname) },
  poweredByHeader: false,
  experimental: {
    // Photos are shrunk in the browser first; the server accepts at most 5 MB each.
    serverActions: { bodySizeLimit: '6mb' },
  },
};

export default nextConfig;
