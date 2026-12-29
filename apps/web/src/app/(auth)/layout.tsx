'use client';

import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { useSession } from '@/features/auth/session';
import { bookingReturnPath } from '@/features/marketplace/booking-handoff';

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { clientSession } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  const isChoosePage = pathname?.startsWith('/auth/choose');
  const isInvitePage = pathname?.startsWith('/auth/invite');
  const isExemptPage = isChoosePage || isInvitePage;

  useEffect(() => {
    // Role selection and invitation acceptance are never auto-redirected
    if (isExemptPage) return;

    // For client auth routes (/login, /register), ONLY redirect if client is already authenticated
    if (clientSession.status === 'authenticated') {
      const redirect =
        pathname === '/login' || pathname === '/register'
          ? bookingReturnPath(new URLSearchParams(window.location.search).get('redirect'))
          : null;
      router.replace(redirect ?? '/');
    }
  }, [clientSession.status, isExemptPage, pathname, router]);

  // Exempt auth routes should render immediately without blocking
  if (isChoosePage) {
    return <main className="h-[100dvh] w-full bg-surface overflow-hidden">{children}</main>;
  }
  if (isInvitePage) {
    return <main className="min-h-[100dvh] w-full bg-surface">{children}</main>;
  }

  // Prevent form flashing on /login or /register while session is checking or already authenticated
  if (clientSession.status === 'loading' || clientSession.status === 'authenticated') {
    return (
      <div
        role="status"
        aria-label="Loading..."
        className="flex min-h-[100dvh] items-center justify-center bg-surface"
      >
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-primary" />
      </div>
    );
  }

  return <main className="h-[100dvh] w-full bg-surface overflow-hidden">{children}</main>;
}
