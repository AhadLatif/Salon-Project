'use client';

import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { AuthHeader } from '@/features/auth/auth-shell';
import authStyles from '@/features/auth/auth-surface.module.css';
import { useSession } from '@/features/auth/session';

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
      router.replace('/');
    }
  }, [clientSession.status, isExemptPage, router]);

  // Exempt auth routes should render immediately without blocking
  if (isChoosePage) {
    return <div className="min-h-[100dvh] w-full bg-surface">{children}</div>;
  }
  if (isInvitePage) {
    return (
      <div className={authStyles.shell}>
        <AuthHeader href="/for-business" label="For business" />
        <main>{children}</main>
      </div>
    );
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

  return <main className="min-h-[100dvh] w-full bg-surface">{children}</main>;
}
