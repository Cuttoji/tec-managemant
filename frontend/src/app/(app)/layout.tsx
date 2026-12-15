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
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 p-3 sm:p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
