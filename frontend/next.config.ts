import type { NextConfig } from 'next';

// ที่อยู่ backend อ่านจาก env เท่านั้น — ห้าม hardcode ที่อื่นในโค้ด
const backendUrl = process.env.BACKEND_URL ?? 'http://127.0.0.1:3001';

const nextConfig: NextConfig = {
  output: process.env.DOCKER_BUILD === '1' ? 'standalone' : undefined,
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
      {
        // รูปแผนที่ถูกเก็บ/เสิร์ฟโดย backend ที่ public/uploads — proxy แบบ same-origin
        source: '/uploads/:path*',
        destination: `${backendUrl}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
