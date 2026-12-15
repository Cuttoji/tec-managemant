import { ApiError, authApi } from './api';
import type { Session } from './types';

/**
 * เข้าสู่ระบบผ่าน session cookie ของ backend (§5)
 * - GET /api/auth/csrf → POST /api/auth/callback/credentials (form-encoded + X-Auth-Return-Redirect)
 * - ยืนยันผลด้วย GET /api/auth/session
 */
export async function login(
  email: string,
  password: string,
  callbackUrl = '/',
): Promise<Session> {
  await authApi.signIn(email, password, callbackUrl);
  const session = await authApi.getSession();
  if (!session?.user) {
    throw new ApiError('อีเมลหรือรหัสผ่านไม่ถูกต้อง', 401);
  }
  return session;
}

/** ออกจากระบบ (POST /api/auth/signout พร้อม csrf + X-Auth-Return-Redirect) */
export async function logout(callbackUrl = '/'): Promise<void> {
  await authApi.signOut(callbackUrl);
}

export async function getSession(): Promise<Session | null> {
  return authApi.getSession();
}
