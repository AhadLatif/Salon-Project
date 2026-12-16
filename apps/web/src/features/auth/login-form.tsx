'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Input } from '@salon/ui';
import { AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { FieldPath } from 'react-hook-form';
import { useForm } from 'react-hook-form';
import { AuthApiError } from '@/features/auth/api';
import { type LoginValues, loginSchema } from '@/features/auth/schemas';
import { useSession } from '@/features/auth/session';
import { fetchMyBusinesses, resolvePostLoginDestination } from '@/features/business';
import { applyServerValidationErrors } from '@/lib/form-draft';
import { AuthShell } from './auth-shell';

export const LOGIN_SERVER_TO_FORM: ReadonlyMap<string, FieldPath<LoginValues>> = new Map([
  ['email', 'email'],
  ['password', 'password'],
]);

export function LoginForm({
  initialPortal = 'partner',
}: {
  initialPortal?: 'partner' | 'client';
} = {}) {
  const router = useRouter();
  const { login } = useSession();
  const [formError, setFormError] = useState<string | null>(null);
  const [hasCredentialError, setHasCredentialError] = useState(false);
  const [loginIntent, setLoginIntent] = useState<string | null>(null);
  const portal = initialPortal;

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onBlur',
    defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const emailParam = params.get('email');
    const intentParam = params.get('intent');
    if (emailParam) {
      setValue('email', emailParam);
    }
    if (intentParam) {
      setLoginIntent(intentParam);
    }
  }, [setValue]);

  async function onSubmit(values: LoginValues) {
    setFormError(null);
    setHasCredentialError(false);
    try {
      await login(values.email, values.password, portal);

      if (portal === 'partner') {
        let businessCount = 0;
        let membershipCheckFailed = false;
        if (loginIntent !== 'create-business') {
          try {
            const businesses = await fetchMyBusinesses();
            businessCount = businesses.length;
          } catch {
            membershipCheckFailed = true;
          }
        }
        router.push(
          resolvePostLoginDestination({
            portal,
            businessCount,
            intent: loginIntent,
            membershipCheckFailed,
          }),
        );
      } else {
        router.push('/');
      }
      router.refresh();
    } catch (error) {
      if (error instanceof AuthApiError && error.details && Object.keys(error.details).length > 0) {
        const { summaryMessage } = applyServerValidationErrors({
          details: error.details,
          serverToForm: LOGIN_SERVER_TO_FORM,
          setError,
        });
        setFormError(summaryMessage ?? error.message);
      } else {
        setHasCredentialError(true);
        setFormError(
          error instanceof AuthApiError ? error.message : 'Email or password is incorrect.',
        );
      }
    }
  }

  return (
    <AuthShell portal={portal} mode="login">
      {/* Heading */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">
          {portal === 'partner' ? 'Partner Log in' : 'Client Log in'}
        </h1>
        <p className="mt-1.5 text-xs text-muted-foreground sm:text-sm">
          {portal === 'partner'
            ? loginIntent === 'create-business'
              ? 'Sign in with your existing account to set up a new salon workspace.'
              : 'Log in to manage your appointments, team & salon workspace.'
            : 'Log in to view your bookings and appointments.'}
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-input border border-danger/40 bg-danger-subtle p-3 text-xs font-medium text-danger"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="email" className="text-xs font-medium text-gray-700">
            Email address
          </label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email || hasCredentialError) || undefined}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
            className="h-11 rounded-input text-sm"
            {...register('email', {
              onChange: () => {
                if (formError) setFormError(null);
                if (hasCredentialError) setHasCredentialError(false);
              },
            })}
          />
          {errors.email && (
            <p id="login-email-error" role="alert" className="text-xs font-medium text-danger">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="text-xs font-medium text-gray-700">
              Password
            </label>
            <span className="text-xs text-gray-400">8+ characters</span>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            aria-invalid={Boolean(errors.password || hasCredentialError) || undefined}
            aria-describedby={errors.password ? 'login-password-error' : undefined}
            className="h-11 rounded-input text-sm"
            {...register('password', {
              onChange: () => {
                if (formError) setFormError(null);
                if (hasCredentialError) setHasCredentialError(false);
              },
            })}
          />
          {errors.password && (
            <p id="login-password-error" role="alert" className="text-xs font-medium text-danger">
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            className="w-full sm:h-12 rounded-btn"
            size="lg"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Logging in…' : 'Log in'}
          </Button>
        </div>
      </form>

      {/* Footer */}
      <div className="mt-6 text-center text-xs text-muted-foreground">
        Don&apos;t have an account?{' '}
        <Link
          href={portal === 'partner' ? '/partner/register' : '/register'}
          className="font-semibold text-primary hover:underline underline-offset-4"
        >
          Sign up
        </Link>
      </div>

      {/* Cross-portal link */}
      <div className="mt-4 pt-4 border-t border-border text-center text-xs text-muted-foreground">
        {portal === 'partner' ? (
          <span>
            Looking to book an appointment as a client?{' '}
            <Link href="/" className="font-semibold text-primary hover:underline">
              Marketplace
            </Link>
            {' · '}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Client log in
            </Link>
          </span>
        ) : (
          <span>
            Are you a salon or wellness business?{' '}
            <Link href="/for-business" className="font-semibold text-primary hover:underline">
              Salon for Business
            </Link>
            {' · '}
            <Link href="/partner/login" className="font-semibold text-primary hover:underline">
              Partner log in
            </Link>
          </span>
        )}
      </div>
    </AuthShell>
  );
}
