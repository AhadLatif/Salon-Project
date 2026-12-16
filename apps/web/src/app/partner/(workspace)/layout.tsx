'use client';

import { Button, Card } from '@salon/ui';
import { AlertCircle, LogOut, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { PartnerAccessGate } from '@/features/auth/components/partner-access-gate';
import { getPartnerLoginHref } from '@/features/auth/partner-return-path';
import { useSession } from '@/features/auth/session';
import { PartnerWorkspaceHub } from '@/features/business/components/partner-workspace-hub';
import { PartnerWorkspaceShell } from '@/features/business/components/workspace-layout';
import { useActiveBusiness } from '@/features/business/context';

export function WorkspaceContent({ children }: { children: ReactNode }) {
  const { businesses, isLoading, isError, error, refetchBusinesses } = useActiveBusiness();
  const { logout } = useSession();
  const router = useRouter();

  // If loading businesses state, show loading spinner
  if (isLoading) {
    return (
      <div
        role="status"
        aria-label="Loading your salon workspace"
        className="flex h-screen h-[100dvh] items-center justify-center bg-gray-50"
      >
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-primary" />
      </div>
    );
  }

  // Never treat a failed membership request as "no businesses / needs onboarding" (`FE-06`)
  if (isError) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-surface p-4">
        <Card
          role="alert"
          className="w-full max-w-md space-y-5 rounded-card border-border p-8 text-center shadow-sm"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger-subtle text-danger">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="space-y-2">
            <h1 className="text-lg font-bold text-primary">Unable to load your workspace</h1>
            <p className="text-sm text-muted-foreground">
              {error?.message ||
                'We could not verify your salon memberships due to a temporary connection issue.'}
            </p>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Button
              type="button"
              onClick={() => {
                void refetchBusinesses();
              }}
              className="gap-2 rounded-btn"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Try again</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                await logout('partner');
                router.replace('/partner/login');
              }}
              className="gap-2 rounded-btn"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // If partner has no businesses after a successful membership check, show the Partner Workspace Setup Hub
  if (businesses.length === 0) {
    return <PartnerWorkspaceHub />;
  }

  return <PartnerWorkspaceShell>{children}</PartnerWorkspaceShell>;
}

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  const { partnerSession, clientSession } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (partnerSession.status === 'unauthenticated' && clientSession.status === 'unauthenticated') {
      router.replace(getPartnerLoginHref());
    }
  }, [partnerSession.status, clientSession.status, router]);

  if (partnerSession.status === 'loading') {
    return (
      <div
        role="status"
        aria-label="Checking your session"
        className="flex h-screen h-[100dvh] items-center justify-center bg-gray-50"
      >
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-primary" />
      </div>
    );
  }

  // If partner is not signed in, but client IS active, render PartnerAccessGate
  if (partnerSession.status !== 'authenticated' && clientSession.status === 'authenticated') {
    return <PartnerAccessGate />;
  }

  if (partnerSession.status !== 'authenticated') {
    return null;
  }

  return <WorkspaceContent>{children}</WorkspaceContent>;
}
