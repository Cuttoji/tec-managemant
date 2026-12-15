import { LoginForm } from '@/components/auth/login-form';

export const metadata = { title: 'เข้าสู่ระบบ' };

function resolveCallbackUrl(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  // รับเฉพาะ path ภายใน (ขึ้นต้นด้วย '/') เพื่อกัน open redirect
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return '/';
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const params = await searchParams;
  const callbackUrl = resolveCallbackUrl(params?.callbackUrl);

  return (
    <main
      data-testid="login-page"
      className="flex min-h-screen items-center justify-center bg-muted/40 p-4"
    >
      <LoginForm callbackUrl={callbackUrl} />
    </main>
  );
}
