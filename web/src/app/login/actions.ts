'use server';

import { AuthError } from 'next-auth';
import { redirect } from 'next/navigation';

import type { Result } from '@/lib/action';
import { signIn } from '@/lib/auth';

export async function login(form: FormData): Promise<Result> {
  try {
    await signIn('credentials', { email: form.get('email'), password: form.get('password'), redirect: false });
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    return 'code' in error && error.code === 'limit'
      ? { error: 'ลองผิดหลายครั้งเกินไป รอ 15 นาทีแล้วลองใหม่' }
      : { error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' };
  }
  redirect('/');
}
