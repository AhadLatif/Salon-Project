'use client';

import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { getPartnerReturnPath } from '@/features/auth/partner-return-path';
import { useSession } from '@/features/auth/session';
import { useActiveBusiness } from '@/features/business/context';
import { resolvePostLoginDestination } from '@/features/business/workspace-state';

export default function PartnerAuthLayout({ children }: { children: ReactNode }) {
  const { partnerSession } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const { businesses, isLoading, isError } = useActiveBusiness();

  useEffect(() => {
    if (partnerSession.status !== 'authenticated') return;
    if (pathname !== '/partner/login') {
      router.replace('/partner/dashboard');
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const intent = params.get('intent');
    if (isLoading && intent !== 'create-business') return;
    const returnTo = getPartnerReturnPath(params.get('returnTo'));
    const fallback = resolvePostLoginDestination({
      portal: 'partner',
      businessCount: businesses.length,
      intent,
      membershipCheckFailed: isError,
    });
    router.replace(
      intent !== 'create-business' && (businesses.length > 0 || isError) && returnTo
        ? returnTo
        : fallback,
    );
  }, [partnerSession.status, router, pathname, businesses.length, isLoading, isError]);

  // While checking session or if already authenticated, prevent form flashing
  if (partnerSession.status === 'loading' || partnerSession.status === 'authenticated') {
    return (
      <div
        role="status"
        aria-label="Opening your partner workspace"
        className="flex min-h-[100dvh] items-center justify-center bg-surface"
      >
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-primary" />
      </div>
    );
  }

  return children;
}
