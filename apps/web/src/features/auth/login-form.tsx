'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Checkbox, Input } from '@salon/ui';
import { AlertCircle, Scissors } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { FieldPath } from 'react-hook-form';
import { useForm } from 'react-hook-form';
import { AuthApiError } from '@/features/auth/api';
import { type LoginValues, loginSchema } from '@/features/auth/schemas';
import { useSession } from '@/features/auth/session';
import { fetchMyBusinesses, resolvePostLoginDestination } from '@/features/business';
import { bookingReturnPath } from '@/features/marketplace/booking-handoff';
import { applyServerValidationErrors } from '@/lib/form-draft';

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
  const [bookingReturnTo, setBookingReturnTo] = useState<string | null>(null);
  const portal = initialPortal;
  const registerHref =
    portal === 'partner'
      ? '/partner/register'
      : bookingReturnTo
        ? `/register?redirect=${encodeURIComponent(bookingReturnTo)}`
        : '/register';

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
    setBookingReturnTo(bookingReturnPath(params.get('redirect')));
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
        router.refresh();
      }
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
    <div className="grid h-[100dvh] w-full grid-cols-1 overflow-hidden lg:grid-cols-2">
      {/* Left Column: Form & Actions */}
      <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto bg-surface p-6 [scrollbar-width:none] sm:p-10 lg:p-12 xl:p-16 [&::-webkit-scrollbar]:hidden">
        <div className="my-auto flex w-full max-w-[400px] flex-col sm:max-w-[420px]">
          {/* Brand header */}
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-input bg-primary text-primary-foreground shadow-sm">
              <Scissors className="h-4 w-4" strokeWidth={2.25} />
            </span>
            <span className="text-sm font-semibold tracking-tight text-primary">
              Salon Platform
            </span>
          </div>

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
                <p
                  id="login-password-error"
                  role="alert"
                  className="text-xs font-medium text-danger"
                >
                  {errors.password.message}
                </p>
              )}
            </div>

            {/* Remember for 30 days & Forgot password */}
            <div className="flex items-center justify-between pt-0.5 text-xs">
              <label
                htmlFor="remember-me"
                className="flex cursor-pointer select-none items-center gap-2 text-gray-600"
              >
                <Checkbox id="remember-me" aria-label="Remember for 30 days" />
                <span>Remember for 30 days</span>
              </label>
              <Link href="#" className="font-medium text-primary hover:underline">
                Forgot password
              </Link>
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

            {/* Or divider */}
            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200" />
              </div>
              <div className="relative flex justify-center text-2xs tracking-widest uppercase">
                <span className="bg-surface px-3 text-gray-400">or</span>
              </div>
            </div>

            {/* Google Log In Button at bottom */}
            <Button
              type="button"
              variant="outline"
              className="w-full sm:h-12 rounded-btn"
              size="lg"
            >
              <svg className="h-4 w-4" viewBox="0 0 488 512" fill="currentColor" aria-hidden="true">
                <path d="M488 261.8C488 403.3 391.1 504 248 504 110.8 504 0 393.2 0 256S110.8 8 248 8c66.8 0 123 24.5 166.3 64.9l-67.5 64.9C258.5 52.6 94.3 116.6 94.3 256c0 86.5 69.1 156.6 153.7 156.6 98.2 0 135-70.4 140.8-106.9H248v-85.3h236.1c2.3 12.7 3.9 24.9 3.9 41.4z" />
              </svg>
              Log in with Google
            </Button>
          </form>

          {/* Footer */}
          <div className="mt-6 text-center text-xs text-muted-foreground">
            Don&apos;t have an account?{' '}
            <Link
              href={registerHref}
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
        </div>
      </div>

      {/* Right Column: Editorial Hero Corner-to-Corner */}
      <div className="relative hidden h-full w-full bg-gray-900 lg:block">
        <Image
          src="/girl-portrait-4.jpg"
          alt="Salon sanctuary portrait"
          fill
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-gray-950/85 via-gray-950/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-8 text-white sm:p-12 lg:p-14 xl:p-16">
          <span className="mb-2.5 inline-block rounded-pill border border-white/20 bg-white/20 px-2.5 py-0.5 text-2xs font-medium tracking-wide text-white/95 uppercase">
            Salon Platform
          </span>
          <h2 className="text-2xl font-bold leading-snug text-white/95 xl:text-3xl">
            Where craft meets effortless salon management.
          </h2>
          <p className="mt-1.5 max-w-md text-xs text-white/70 xl:text-sm">
            Engineered for modern salons, barbers, and aesthetic studios.
          </p>
        </div>
      </div>
    </div>
  );
}
