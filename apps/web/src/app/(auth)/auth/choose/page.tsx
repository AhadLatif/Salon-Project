'use client';

import { Button, SegmentedControl } from '@salon/ui';
import { ArrowLeft, ArrowRight, Building2, Scissors, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

const AUTH_MODE_OPTIONS = [
  { value: 'login' as const, label: 'Log in' },
  { value: 'register' as const, label: 'Sign up' },
] as const;

import { useSession } from '@/features/auth/session';

function ChooseRoleContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { clientSession, partnerSession } = useSession();

  const mode = searchParams?.get('mode') === 'register' ? 'register' : 'login';
  const isRegister = mode === 'register';

  const handleSelectClient = () => {
    if (isRegister) {
      router.push('/register');
      return;
    }
    if (clientSession.status === 'authenticated') {
      router.push('/');
    } else {
      router.push('/login');
    }
  };

  const handleSelectPartner = () => {
    if (isRegister) {
      router.push('/partner/register');
      return;
    }
    if (partnerSession.status === 'authenticated') {
      router.push('/partner/dashboard');
    } else {
      router.push('/partner/login');
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex flex-col bg-surface">
      {/* Top Header */}
      <header className="flex h-16 items-center justify-between px-6 md:px-12 bg-surface border-b border-border">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-input bg-primary text-primary-foreground shadow-sm">
            <Scissors className="h-4 w-4" strokeWidth={2.25} />
          </span>
          <span className="text-sm font-semibold tracking-tight text-primary">Salon Platform</span>
        </Link>

        <Button
          variant="ghost"
          size="sm"
          asChild
          className="gap-1.5 text-xs text-muted-foreground hover:text-primary rounded-btn"
        >
          <Link href="/">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Marketplace</span>
          </Link>
        </Button>
      </header>

      {/* Main Centered Selection Canvas */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-2xl mx-auto space-y-8 animate-step-enter">
          {/* Header & Mode Switcher */}
          <div className="text-center space-y-3">
            {/* Mode Segregation Switcher */}
            <SegmentedControl
              value={mode}
              onChange={(nextMode) => router.push(`/auth/choose?mode=${nextMode}`)}
              options={AUTH_MODE_OPTIONS}
              variant="primary"
              size="md"
              aria-label="Authentication mode"
            />

            <div className="space-y-1.5 pt-1">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-primary">
                {isRegister ? 'Sign up for Salon Platform' : 'Log in to Salon Platform'}
              </h1>
              <p className="text-sm text-muted-foreground">
                {isRegister
                  ? 'Choose the type of account you want to create'
                  : 'Choose the account type you want to access'}
              </p>
            </div>
          </div>

          {/* Two Intuitive Clickable Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Card 1: Client */}
            <button
              type="button"
              onClick={handleSelectClient}
              className="group flex flex-col justify-between p-6 sm:p-7 min-h-[200px] rounded-card border border-border bg-surface text-left hover:border-primary hover:shadow-md transition-[border-color,box-shadow] duration-150 ease-out cursor-pointer"
            >
              <div className="space-y-4">
                <span className="flex h-12 w-12 items-center justify-center rounded-input bg-gray-100 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                  <User className="h-6 w-6" strokeWidth={1.85} />
                </span>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-primary tracking-tight">Client</h2>
                    {!isRegister && clientSession.status === 'authenticated' && (
                      <span className="rounded-pill bg-gray-100 text-primary px-2 py-0.5 text-2xs font-semibold">
                        Logged in
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {isRegister
                      ? 'Register to book appointments, discover salons and manage bookings'
                      : 'Book salons, spas, and wellness appointments'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary pt-3">
                <span>
                  {isRegister
                    ? 'Sign up as client'
                    : clientSession.status === 'authenticated'
                      ? 'Go to Marketplace'
                      : 'Log in as client'}
                </span>
                <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>

            {/* Card 2: Professional */}
            <button
              type="button"
              onClick={handleSelectPartner}
              className="group flex flex-col justify-between p-6 sm:p-7 min-h-[200px] rounded-card border border-border bg-surface text-left hover:border-primary hover:shadow-md transition-[border-color,box-shadow] duration-150 ease-out cursor-pointer"
            >
              <div className="space-y-4">
                <span className="flex h-12 w-12 items-center justify-center rounded-input bg-gray-100 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                  <Building2 className="h-6 w-6" strokeWidth={1.85} />
                </span>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-primary tracking-tight">Professional</h2>
                    {!isRegister && partnerSession.status === 'authenticated' && (
                      <span className="rounded-pill bg-gray-100 text-primary px-2 py-0.5 text-2xs font-semibold">
                        Logged in
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {isRegister
                      ? 'Register your salon workspace, manage team schedules & bookings'
                      : 'Manage your salon workspace, team, and bookings'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary pt-3">
                <span>
                  {isRegister
                    ? 'Sign up as professional'
                    : partnerSession.status === 'authenticated'
                      ? 'Go to Dashboard'
                      : 'Log in as professional'}
                </span>
                <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          </div>

          {/* Bottom Switch Link */}
          <div className="text-center text-xs text-muted-foreground pt-2">
            {isRegister ? (
              <span>
                Already have an account?{' '}
                <Link
                  href="/auth/choose?mode=login"
                  className="font-semibold text-primary hover:underline"
                >
                  Log in
                </Link>
              </span>
            ) : (
              <span>
                Don&apos;t have an account?{' '}
                <Link
                  href="/auth/choose?mode=register"
                  className="font-semibold text-primary hover:underline"
                >
                  Sign up
                </Link>
              </span>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default function ChooseRolePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] w-full flex items-center justify-center bg-surface">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-primary" />
        </div>
      }
    >
      <ChooseRoleContent />
    </Suspense>
  );
}
