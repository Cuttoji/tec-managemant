import { requireUser, signOut } from '@/lib/auth';
import { isAdmin } from '@/lib/permissions';
import { Logo } from '@/ui/company';
import { Nav } from '@/ui/nav';

async function logout() {
  'use server';
  await signOut({ redirectTo: '/login' });
}

export default async function AppLayout({ children }: LayoutProps<'/'>) {
  const user = await requireUser();
  return (
    <div className="md:flex">
      <Nav name={user.name} admin={isAdmin(user)} logo={<Logo className="h-9 w-auto" />} logout={logout} />
      <main className="min-w-0 flex-1 p-4 pb-16 sm:p-6 print:p-0"><div className="mx-auto max-w-6xl">{children}</div></main>
    </div>
  );
}
