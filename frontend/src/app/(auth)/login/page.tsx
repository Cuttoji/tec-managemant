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
      className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top_left,var(--color-secondary),transparent_22rem)] p-4"
    >
      <div className="grid w-full max-w-4xl overflow-hidden rounded-[2rem] border border-border/80 bg-card shadow-[0_24px_80px_oklch(0.30_0.04_155/12%)] md:grid-cols-[0.9fr_1.1fr]">
        <section className="hidden flex-col justify-between bg-primary p-8 text-primary-foreground md:flex">
          <div>
            <p className="text-sm font-medium opacity-80">Tec Manage</p>
            <h2 className="mt-8 max-w-xs text-3xl font-semibold leading-tight tracking-tight">
              ดูแลครุภัณฑ์และงานซ่อมได้อย่างเป็นระบบ
            </h2>
          </div>
          <p className="max-w-xs text-sm leading-6 opacity-75">
            จัดการข้อมูล ติดตามสถานะ และสรุปรายงานในที่เดียว
          </p>
        </section>
        <section className="p-1 md:p-5">
          <LoginForm callbackUrl={callbackUrl} />
        </section>
      </div>
    </main>
  );
}
