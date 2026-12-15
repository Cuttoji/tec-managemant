'use client';

import useSWR from 'swr';
import { api } from '@/lib/api';
import type { User } from '@/lib/types';
import type { UserCreateInput, UserUpdateInput } from '@/lib/validators';

/**
 * GET /api/users (ADMIN)
 * backend ตอบเป็น `{ items }` — hook แปลงให้ผู้เรียกได้ array
 */
export function useUsers() {
  return useSWR<User[]>('/api/users', (url: string) =>
    api.get<{ items: User[] }>(url).then((r) => r.items),
  );
}

export function useUser(id: string | undefined) {
  const key = id ? `/api/users/${id}` : null;
  return useSWR<User>(key, (url: string) => api.get<User>(url));
}

/** GET /api/users/[id]/permissions (ADMIN) */
export function useUserPermissions(id: number | string | undefined) {
  const key = id != null ? `/api/users/${id}/permissions` : null;
  return useSWR<{ permissions: string[] }>(key, (url: string) =>
    api.get<{ permissions: string[] }>(url),
  );
}

// ─── Mutations — เรียก api แล้วคืนผลลัพธ์ (หน้าเว็บเรียก SWR mutate เอง) ─────────

/** POST /api/users (ADMIN) */
export function createUser(input: UserCreateInput): Promise<User> {
  return api.post<User>('/api/users', input);
}

/** PUT /api/users/[id] (ADMIN) */
export function updateUser(id: number | string, input: UserUpdateInput): Promise<User> {
  return api.put<User>(`/api/users/${id}`, input);
}

/** POST /api/users/[id]/deactivate (ADMIN) — เพิกถอน API token ของผู้ใช้ด้วย */
export function deactivateUser(id: number | string): Promise<{ ok: boolean }> {
  return api.post<{ ok: boolean }>(`/api/users/${id}/deactivate`);
}

/** POST /api/users/[id]/permissions (ADMIN) — เฉพาะ TECHNICIAN */
export function grantPermission(
  id: number | string,
  permission: string,
): Promise<{ permission: string }> {
  return api.post<{ permission: string }>(`/api/users/${id}/permissions`, {
    permission,
  });
}

/** DELETE /api/users/[id]/permissions/[permission] (ADMIN) */
export function revokePermission(
  id: number | string,
  permission: string,
): Promise<{ ok: boolean }> {
  return api.delete<{ ok: boolean }>(
    `/api/users/${id}/permissions/${encodeURIComponent(permission)}`,
  );
}
