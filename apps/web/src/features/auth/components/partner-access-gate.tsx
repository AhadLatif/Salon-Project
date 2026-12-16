'use client';

import { Button } from '@salon/ui';
import { ArrowLeft, Building2, KeyRound, LogOut, ShieldAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { getPartnerLoginHref } from '@/features/auth/partner-return-path';
import { useSession } from '@/features/auth/session';

export function PartnerAccessGate() {
  const { clientSession, logout } = useSession();
  const router = useRouter();

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-gray-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-8 shadow-sm text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface-faded border border-border text-primary shadow-sm">
          <Building2 className="h-7 w-7 text-primary" strokeWidth={1.75} />
        </div>

        <div className="mt-5 inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface-faded px-3 py-1 text-xs font-medium text-muted-foreground">
          <ShieldAlert className="h-3.5 w-3.5 text-primary" />
          <span>Client Account Active</span>
        </div>

        <h1 className="mt-3 text-xl font-bold tracking-tight text-primary sm:text-2xl">
          Partner Workspace Authentication
        </h1>

        <p className="mt-2.5 text-xs text-muted-foreground sm:text-sm leading-relaxed">
          You are currently signed in as{' '}
          <span className="font-semibold text-primary">
            {clientSession.user?.email || 'a client'}
          </span>{' '}
          on the Client side. Salon operations require authenticating as a Partner.
        </p>

        <div className="mt-6 space-y-3">
          <Button
            className="w-full justify-center gap-2 rounded-btn"
            size="lg"
            onClick={() => router.push(getPartnerLoginHref())}
          >
            <KeyRound className="h-4 w-4" />
            <span>Sign in to Partner Account</span>
          </Button>

          <Button
            variant="outline"
            className="w-full justify-center gap-2 rounded-btn"
            size="lg"
            onClick={() => router.push('/partner/register')}
          >
            <Building2 className="h-4 w-4" />
            <span>Register as Salon Partner</span>
          </Button>

          <Button
            variant="ghost"
            className="w-full justify-center gap-2 rounded-btn text-xs text-muted-foreground hover:text-primary"
            size="sm"
            onClick={() => router.push('/')}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Return to Client Marketplace</span>
          </Button>
        </div>

        <div className="mt-6 border-t border-border pt-4">
          <button
            type="button"
            onClick={async () => {
              const loginHref = getPartnerLoginHref();
              await logout('client');
              router.push(loginHref);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out of Client account</span>
          </button>
        </div>
      </div>
    </div>
  );
}
