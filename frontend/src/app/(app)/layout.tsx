'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';

import { Sidebar } from '@/components/layout/sidebar';
import { Topbar } from '@/components/layout/topbar';
import { LoadingState } from '@/components/shared/states';
import { useSession } from '@/hooks/useSession';

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading } = useSession();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  // client guard: ถ้าไม่มี session ให้ redirect ไป /login
  React.useEffect(() => {
    if (!isLoading && !user) {
      const callbackUrl = encodeURIComponent(pathname || '/');
      router.replace(`/login?callbackUrl=${callbackUrl}`);
    }
  }, [isLoading, user, router, pathname]);

  if (isLoading || !user) {
    return <LoadingState label="กำลังตรวจสอบสิทธิ์การเข้าใช้งาน..." />;
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenSidebar={() => setSidebarOpen(true)} />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
