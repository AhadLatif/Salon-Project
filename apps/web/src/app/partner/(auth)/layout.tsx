'use client';

import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { useSession } from '@/features/auth/session';

export default function PartnerAuthLayout({ children }: { children: ReactNode }) {
  const { partnerSession } = useSession();
  const router = useRouter();

  useEffect(() => {
    // If partner is already authenticated, redirect directly to partner dashboard
    if (partnerSession.status === 'authenticated') {
      router.replace('/partner/dashboard');
    }
  }, [partnerSession.status, router]);

  // While checking session or if already authenticated, prevent form flashing
  if (partnerSession.status === 'loading' || partnerSession.status === 'authenticated') {
    return (
      <div
        role="status"
        aria-label="Redirecting to your dashboard..."
        className="flex min-h-[100dvh] items-center justify-center bg-surface"
      >
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-primary" />
      </div>
    );
  }

  return children;
}
