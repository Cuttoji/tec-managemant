'use client';

import useSWR from 'swr';
import { authApi } from '@/lib/api';
import type { Session } from '@/lib/types';

/** อ่าน session จาก GET /api/auth/session (ใช้ SWR cache ร่วมกันทั้งแอป) */
export function useSession() {
  const { data, error, isLoading, mutate } = useSWR<Session | null>(
    '/api/auth/session',
    () => authApi.getSession(),
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );

  return {
    session: data ?? null,
    user: data?.user ?? null,
    isLoading,
    error: error as Error | undefined,
    mutate,
  };
}
