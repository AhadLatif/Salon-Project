'use client';

import { SegmentedControl } from '@salon/ui';
import { Building2, User } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

const AUTH_MODE_OPTIONS = [
  { value: 'login' as const, label: 'Log in' },
  { value: 'register' as const, label: 'Sign up' },
] as const;

import { AuthRoleCard } from '@/features/auth/auth-role-card';
import { AuthHeader } from '@/features/auth/auth-shell';
import s from '@/features/auth/auth-surface.module.css';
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
    <div className={s.shell}>
      <AuthHeader />
      <section className={s.choose} aria-labelledby="choose-account-title">
        <div className={s.chooseIntro}>
          <SegmentedControl
            value={mode}
            onChange={(nextMode) => router.push(`/auth/choose?mode=${nextMode}`)}
            options={AUTH_MODE_OPTIONS}
            variant="primary"
            size="md"
            aria-label="Authentication mode"
          />
          <h1 id="choose-account-title">
            {isRegister ? 'Join Salon Ahat' : 'Log in to Salon Ahat'}
          </h1>
          <p>Choose the account that fits what you want to do.</p>
        </div>
        <div className={s.roleGrid}>
          <AuthRoleCard
            title="Customer"
            icon={User}
            description="Find studios, explore treatments and manage your appointments."
            action={
              isRegister
                ? 'Sign up as a customer'
                : clientSession.status === 'authenticated'
                  ? 'Open marketplace'
                  : 'Log in as a customer'
            }
            signedIn={!isRegister && clientSession.status === 'authenticated'}
            onSelect={handleSelectClient}
          />
          <AuthRoleCard
            title="Salon professional"
            icon={Building2}
            description="Set up or manage your salon, services, team and calendar."
            action={
              isRegister
                ? 'Sign up as a professional'
                : partnerSession.status === 'authenticated'
                  ? 'Open dashboard'
                  : 'Log in as a professional'
            }
            signedIn={!isRegister && partnerSession.status === 'authenticated'}
            onSelect={handleSelectPartner}
          />
        </div>
      </section>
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
