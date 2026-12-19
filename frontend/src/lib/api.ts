import type { ApiErrorBody, ApiIssue, Session } from './types';

// ─── Error ────────────────────────────────────────────────────────────────────

export class ApiError extends Error {
  readonly status: number;
  readonly issues?: ApiIssue[];

  constructor(message: string, status: number, issues?: ApiIssue[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.issues = issues;
  }
}

// แปลงข้อความ error ตามสัญญา SPEC.md §6.1 → ข้อความไทยที่อ่านง่าย
const STATUS_MESSAGE: Record<number, string> = {
  400: 'ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง',
  401: 'กรุณาเข้าสู่ระบบใหม่',
  403: 'คุณไม่มีสิทธิ์ดำเนินการนี้',
  404: 'ไม่พบข้อมูลที่ต้องการ',
  409: 'ข้อมูลนี้มีอยู่แล้วในระบบ',
  500: 'เซิร์ฟเวอร์เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง',
};

const SERVER_MESSAGE: Record<string, string> = {
  Unauthorized: 'กรุณาเข้าสู่ระบบใหม่',
  UNAUTHORIZED: 'กรุณาเข้าสู่ระบบใหม่',
  Forbidden: 'คุณไม่มีสิทธิ์ดำเนินการนี้',
  'Not found': 'ไม่พบข้อมูลที่ต้องการ',
  'Already exists': 'ข้อมูลนี้มีอยู่แล้วในระบบ',
  'Related record not found': 'ไม่พบข้อมูลที่อ้างอิงถึง',
  'Validation failed': 'ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง',
  'Invalid JSON body': 'รูปแบบข้อมูลที่ส่งไม่ถูกต้อง',
  'Internal server error': 'เซิร์ฟเวอร์เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง',
};

export function messageForStatus(status: number, serverError?: string): string {
  if (serverError) {
    if (SERVER_MESSAGE[serverError]) return SERVER_MESSAGE[serverError];
    if (serverError.startsWith('Permission denied')) {
      return 'คุณไม่มีสิทธิ์ดำเนินการนี้';
    }
  }
  return STATUS_MESSAGE[status] ?? 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง';
}

// ─── 401 → /login ─────────────────────────────────────────────────────────────

let isRedirecting = false;

export function handleUnauthorized(): void {
  if (typeof window === 'undefined') return;
  const { pathname, search } = window.location;
  if (pathname.startsWith('/login')) return;
  if (isRedirecting) return;
  isRedirecting = true;
  const url = new URL('/login', window.location.origin);
  url.searchParams.set('callbackUrl', pathname + search);
  window.location.assign(url.toString());
}

// ─── Typed fetch client (ตัวเดียว) ────────────────────────────────────────────

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** ส่ง body เป็นข้อความดิบ (เช่น อัปโหลด CSV/XML) — ไม่ JSON-encode — ใช้คู่กับ contentType */
  rawBody?: string;
  contentType?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** ข้ามการ redirect ไป /login เมื่อ 401 (ใช้กับการเช็ก session) */
  skipAuthRedirect?: boolean;
}

async function rawRequest(path: string, options: RequestOptions = {}): Promise<Response> {
  const { method = 'GET', body, rawBody, contentType, headers, signal, skipAuthRedirect } =
    options;

  const res = await fetch(path, {
    method,
    credentials: 'include',
    signal,
    headers: {
      Accept: 'application/json',
      ...(rawBody !== undefined
        ? { 'Content-Type': contentType ?? 'text/plain; charset=utf-8' }
        : body !== undefined
          ? { 'Content-Type': 'application/json' }
          : {}),
      ...headers,
    },
    ...(rawBody !== undefined
      ? { body: rawBody }
      : body !== undefined
        ? { body: JSON.stringify(body) }
        : {}),
  });

  if (res.status === 401 && !skipAuthRedirect) {
    handleUnauthorized();
  }

  return res;
}

async function toApiError(res: Response): Promise<ApiError> {
  let body: ApiErrorBody | null = null;
  try {
    body = (await res.json()) as ApiErrorBody;
  } catch {
    body = null;
  }
  const message = messageForStatus(res.status, body?.error);
  return new ApiError(message, res.status, body?.issues);
}

async function parseResponse<T>(res: Response): Promise<T> {
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

type OptionsWithoutBody = Omit<RequestOptions, 'method' | 'body'>;

export const api = {
  async get<T>(path: string, options?: OptionsWithoutBody): Promise<T> {
    return parseResponse<T>(await rawRequest(path, { ...options, method: 'GET' }));
  },
  async post<T>(path: string, body?: unknown, options?: OptionsWithoutBody): Promise<T> {
    return parseResponse<T>(await rawRequest(path, { ...options, method: 'POST', body }));
  },
  /** ส่ง body เป็นข้อความดิบ (CSV/XML) — ไม่ JSON-encode — ใช้กับ /api/import/bradmin* */
  async postText<T>(
    path: string,
    text: string,
    contentType = 'text/plain; charset=utf-8',
    options?: OptionsWithoutBody,
  ): Promise<T> {
    return parseResponse<T>(
      await rawRequest(path, { ...options, method: 'POST', rawBody: text, contentType }),
    );
  },
  async put<T>(path: string, body?: unknown, options?: OptionsWithoutBody): Promise<T> {
    return parseResponse<T>(await rawRequest(path, { ...options, method: 'PUT', body }));
  },
  async patch<T>(path: string, body?: unknown, options?: OptionsWithoutBody): Promise<T> {
    return parseResponse<T>(await rawRequest(path, { ...options, method: 'PATCH', body }));
  },
  async delete<T>(path: string, options?: OptionsWithoutBody): Promise<T> {
    return parseResponse<T>(await rawRequest(path, { ...options, method: 'DELETE' }));
  },
};

/** fetcher สำหรับ SWRConfig (ใช้ path เป็น key) */
export const swrFetcher = <T>(url: string): Promise<T> => api.get<T>(url);

// ─── Auth endpoints (§5) — ไม่ใช้ next-auth, เรียกเองผ่าน fetch client ─────────

/** ถ้า Auth.js ตอบ url ที่ชี้คนละ origin (เช่น :3001) ถือเป็นบั๊ก config AUTH_URL */
function assertSameOriginUrl(rawUrl: string): void {
  if (typeof window === 'undefined') return;
  try {
    const target = new URL(rawUrl, window.location.origin);
    if (target.origin !== window.location.origin) {
      throw new ApiError(
        'การตั้งค่า backend ไม่ถูกต้อง (AUTH_URL ของ backend ต้องชี้ origin ของ frontend)',
        500,
      );
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    // URL parse ไม่ได้ → ข้าม (ปล่อยให้เช็ก session เป็นตัวตัดสิน)
  }
}

async function postForm(
  path: string,
  form: URLSearchParams,
): Promise<{ url?: string } | null> {
  const res = await fetch(path, {
    method: 'POST',
    credentials: 'include',
    redirect: 'manual',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
      // ทำให้ Auth.js คืน JSON { url } แทน 302 (ไม่ให้เบราว์เซอร์นำทางไป backend)
      'X-Auth-Return-Redirect': '1',
    },
    body: form.toString(),
  });

  if (res.type === 'opaqueredirect' || res.status === 302) {
    // fallback: อ่าน Location ได้เฉพาะบาง environment แต่ไม่ให้ที่อยู่ backend หลุด
    const location = res.headers.get('location');
    if (location) assertSameOriginUrl(location);
    return null;
  }

  let data: { url?: string } | null = null;
  try {
    data = (await res.json()) as { url?: string };
  } catch {
    data = null;
  }
  if (data?.url) assertSameOriginUrl(data.url);
  return data;
}

export const authApi = {
  async getCsrfToken(): Promise<string> {
    const res = await rawRequest('/api/auth/csrf', { skipAuthRedirect: true });
    const data = await parseResponse<{ csrfToken: string }>(res);
    return data.csrfToken;
  },

  async signIn(email: string, password: string, callbackUrl = '/'): Promise<void> {
    const csrfToken = await this.getCsrfToken();
    const form = new URLSearchParams({ email, password, csrfToken, callbackUrl });
    await postForm('/api/auth/callback/credentials', form);
  },

  async getSession(): Promise<Session | null> {
    const res = await rawRequest('/api/auth/session', { skipAuthRedirect: true });
    if (res.status === 401) return null;
    const data = await parseResponse<Session | null>(res);
    return data && data.user ? data : null;
  },

  async signOut(callbackUrl = '/'): Promise<void> {
    const csrfToken = await this.getCsrfToken();
    const form = new URLSearchParams({ csrfToken, callbackUrl });
    await postForm('/api/auth/signout', form);
  },
};
