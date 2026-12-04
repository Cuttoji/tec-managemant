import { auth } from '@/lib/auth';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * API-only proxy (formerly `middleware`).
 * ทุก route ยกเว้น NextAuth endpoints ต้องมี session
 * (ไม่มี UI ให้ redirect แล้ว จึงตอบ 401 JSON แทน)
 *
 * คำขอที่แนบ `Authorization: Bearer <token>` จะถูกปล่อยผ่านไปให้ route handler
 * ตรวจสอบ API token เอง (proxy เห็นเฉพาะ cookie session ของ NextAuth)
 */
export default auth((req: NextRequest & { auth: any }) => {
  const authorization = req.headers.get('authorization');
  if (authorization?.toLowerCase().startsWith('bearer ')) {
    return NextResponse.next();
  }

  if (!req.auth?.user) {
    return NextResponse.json(
      { error: 'UNAUTHORIZED', message: 'Authentication required' },
      { status: 401 },
    );
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    /*
     * Match all paths except:
     * - _next/static, _next/image (Next.js internals)
     * - favicon.ico
     * - api/auth (NextAuth endpoints)
     */
    '/((?!_next/static|_next/image|favicon.ico|api/auth|api/health).*)',
  ],
};
