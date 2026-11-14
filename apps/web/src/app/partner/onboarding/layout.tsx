'use client';

import { Button, Card } from '@salon/ui';
import { AlertCircle, ArrowLeft, Building2, LogOut, RefreshCw, Scissors } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { type ReactNode, Suspense, useEffect } from 'react';
import { PartnerAccessGate } from '@/features/auth/components/partner-access-gate';
import { useSession } from '@/features/auth/session';
import { shouldRedirectFromOnboarding, useActiveBusiness } from '@/features/business';

function OnboardingShell({ children }: { children: ReactNode }) {
  const { partnerSession, logout } = useSession();
  const { businesses, isLoading, isError, error, refetchBusinesses } = useActiveBusiness();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mode = searchParams.get('mode');

  const shouldRedirect = shouldRedirectFromOnboarding({
    isLoading,
    isError,
    businessCount: businesses.length,
    mode,
  });

  // If user already belongs to one or more workspaces and did not explicitly request `?mode=new`,
  // redirect them to their active workspace dashboard.
  useEffect(() => {
    if (shouldRedirect) {
      router.replace('/partner/dashboard');
    }
  }, [shouldRedirect, router]);

  if (isLoading || shouldRedirect) {
    return (
      <div
        role="status"
        aria-label={shouldRedirect ? 'Redirecting to your dashboard' : 'Checking your memberships'}
        className="flex min-h-[100dvh] items-center justify-center bg-surface"
      >
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-primary" />
      </div>
    );
  }

  // Never render the onboarding wizard when membership verification failed (`FE-06`)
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
            <h1 className="text-lg font-bold text-primary">Unable to verify your workspace</h1>
            <p className="text-sm text-muted-foreground">
              {error?.message ||
                'We could not verify your existing salon memberships. Please retry before creating a new business.'}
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

  return (
    <div className="flex min-h-[100dvh] flex-col bg-surface">
      {/* Top minimal header */}
      <header className="flex h-16 items-center justify-between bg-surface px-6 md:px-12">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-input bg-primary text-primary-foreground shadow-sm">
            <Scissors className="h-4 w-4" strokeWidth={2.25} />
          </span>
          <span className="text-sm font-semibold tracking-tight text-primary">Salon Platform</span>
          <span className="hidden sm:inline-block rounded-pill bg-gray-100 px-2 py-0.5 text-2xs font-medium text-muted-foreground uppercase tracking-wider">
            {businesses.length > 0 ? 'New Business Setup' : 'Partner Setup'}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {businesses.length > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                router.push('/partner/dashboard');
              }}
              className="gap-1.5 text-xs text-muted-foreground hover:text-primary rounded-btn"
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>Back to workspace</span>
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                router.push('/');
              }}
              className="gap-1.5 text-xs text-muted-foreground hover:text-primary rounded-btn"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Marketplace</span>
            </Button>
          )}

          <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground pl-1">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-primary">
              {partnerSession.user?.fullName?.charAt(0).toUpperCase() || 'P'}
            </div>
            <span>{partnerSession.user?.email}</span>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={async () => {
              await logout('partner');
              router.push('/partner/login');
            }}
            className="gap-1.5 text-xs rounded-btn"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </Button>
        </div>
      </header>

      {/* Main onboarding content shell */}
      <main className="flex-1 w-full flex flex-col bg-surface">{children}</main>
    </div>
  );
}

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  const { partnerSession, clientSession } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (partnerSession.status === 'unauthenticated' && clientSession.status === 'unauthenticated') {
      router.replace('/partner/register');
    }
  }, [partnerSession.status, clientSession.status, router]);

  if (partnerSession.status === 'loading') {
    return (
      <div
        role="status"
        aria-label="Checking your session"
        className="flex min-h-[100dvh] items-center justify-center bg-surface"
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

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center bg-surface">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-primary" />
        </div>
      }
    >
      <OnboardingShell>{children}</OnboardingShell>
    </Suspense>
  );
}
