'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ClipboardEvent, useEffect, useRef, useState } from 'react';
import type { FieldPath } from 'react-hook-form';
import { useForm } from 'react-hook-form';
import {
  AuthApiError,
  checkEmailRequest,
  requestOtpRequest,
  verifyOtpRequest,
} from '@/features/auth/api';
import { RegisterDetailsStepForm } from '@/features/auth/register-details-step';
import {
  RegisterEmailStepForm,
  RegisterOtpStepForm,
} from '@/features/auth/register-email-otp-steps';
import { type RegisterValues, registerSchema } from '@/features/auth/schemas';
import { useSession } from '@/features/auth/session';
import { applyServerValidationErrors } from '@/lib/form-draft';
import { AuthShell, AuthStepProgress } from './auth-shell';

type RegisterStep = 'email' | 'otp' | 'details';

export const REGISTER_SERVER_TO_FORM: ReadonlyMap<string, FieldPath<RegisterValues>> = new Map([
  ['firstName', 'firstName'],
  ['lastName', 'lastName'],
  ['email', 'email'],
  ['password', 'password'],
  ['confirmPassword', 'confirmPassword'],
]);

export function RegisterForm({
  initialPortal = 'partner',
}: {
  initialPortal?: 'partner' | 'client';
} = {}) {
  const router = useRouter();
  const { register: registerAccount } = useSession();
  const portal = initialPortal;

  const [step, setStep] = useState<RegisterStep>('email');
  const [email, setEmail] = useState('');
  const [signupToken, setSignupToken] = useState<string | undefined>(undefined);
  const [accountAlreadyExists, setAccountAlreadyExists] = useState(false);

  const [otp, setOtp] = useState<string[]>(['', '', '', '', '', '']);
  const [resendCooldown, setResendCooldown] = useState(30);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const verificationAttempt = useRef(0);

  const [formError, setFormError] = useState<string | null>(null);
  const [emailFieldError, setEmailFieldError] = useState<string | null>(null);
  const [otpFieldError, setOtpFieldError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors: formErrors, isSubmitting: isRegistering },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onBlur',
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  useEffect(() => {
    if (step !== 'otp' || resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [step, resendCooldown]);

  useEffect(() => {
    if (step === 'otp') {
      const timer = setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [step]);

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);
    setEmailFieldError(null);
    setAccountAlreadyExists(false);
    const trimmed = email.trim().toLowerCase();

    if (!trimmed?.includes('@')) {
      setEmailFieldError('Please enter a valid email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { exists } = await checkEmailRequest(trimmed);
      if (exists) {
        setAccountAlreadyExists(true);
        setEmail(trimmed);
        setFormError('An account with this email already exists.');
        return;
      }

      const res = await requestOtpRequest(trimmed, portal);
      setEmail(trimmed);
      setSignupToken(res.signupToken);
      setStep('otp');
      setResendCooldown(30);
      setOtp(['', '', '', '', '', '']);
    } catch (error) {
      if (error instanceof AuthApiError && error.details?.email) {
        setEmailFieldError(error.details.email);
      }
      setFormError(
        error instanceof AuthApiError
          ? error.message
          : 'Failed to send verification code. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const handleOtpChange = (index: number, val: string) => {
    if (!/^\d*$/.test(val)) return;
    const digit = val.slice(-1);
    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);
    if (formError) setFormError(null);
    if (otpFieldError) setOtpFieldError(null);
    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const newOtp = [...otp];
    for (let i = 0; i < pasted.length; i++) {
      newOtp[i] = pasted[i] || '';
    }
    setOtp(newOtp);
    if (otpFieldError) setOtpFieldError(null);
    const nextIdx = Math.min(pasted.length, 5);
    otpInputRefs.current[nextIdx]?.focus();
  };

  async function handleOtpSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);
    setOtpFieldError(null);
    const code = otp.join('').trim();

    if (code.length < 6) {
      setOtpFieldError('Please enter all 6 digits of your verification code.');
      return;
    }

    const attempt = ++verificationAttempt.current;
    setIsSubmitting(true);
    try {
      await verifyOtpRequest(email, code, signupToken ?? undefined, portal);
      if (attempt !== verificationAttempt.current) return;
      setValue('email', email);
      setStep('details');
      setFormError(null);
    } catch (error) {
      if (attempt !== verificationAttempt.current) return;
      if (error instanceof AuthApiError && error.details?.code) {
        setOtpFieldError(error.details.code);
      }
      setFormError(
        error instanceof AuthApiError
          ? error.message
          : 'Invalid or expired verification code. Please try again.',
      );
    } finally {
      if (attempt === verificationAttempt.current) setIsSubmitting(false);
    }
  }

  async function handleResendCode() {
    if (resendCooldown > 0 || isSubmitting) return;
    const attempt = ++verificationAttempt.current;
    setFormError(null);
    setOtpFieldError(null);
    setIsSubmitting(true);
    try {
      const res = await requestOtpRequest(email, portal);
      if (attempt !== verificationAttempt.current) return;
      setSignupToken(res.signupToken);
      setResendCooldown(30);
      setOtp(['', '', '', '', '', '']);
      otpInputRefs.current[0]?.focus();
    } catch (error) {
      if (attempt !== verificationAttempt.current) return;
      setFormError(
        error instanceof AuthApiError ? error.message : 'Failed to resend code. Please try again.',
      );
    } finally {
      if (attempt === verificationAttempt.current) setIsSubmitting(false);
    }
  }

  async function onRegisterDetailsSubmit(values: RegisterValues) {
    setFormError(null);
    try {
      await registerAccount(
        {
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          email: values.email,
          password: values.password,
        },
        portal,
      );

      router.push(portal === 'partner' ? '/partner/onboarding' : '/');
      router.refresh();
    } catch (error) {
      if (error instanceof AuthApiError && error.details && Object.keys(error.details).length > 0) {
        const { summaryMessage } = applyServerValidationErrors({
          details: error.details,
          serverToForm: REGISTER_SERVER_TO_FORM,
          setError,
        });
        setFormError(summaryMessage ?? error.message);
      } else {
        setFormError(
          error instanceof AuthApiError ? error.message : 'Something went wrong. Please try again.',
        );
      }
    }
  }

  return (
    <AuthShell portal={portal} mode="register">
      <AuthStepProgress step={step} />
      {step === 'email' && (
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            {portal === 'partner' ? 'Register partner account' : 'Register client account'}
          </h1>
          <p className="mt-1.5 text-xs text-muted-foreground sm:text-sm">
            {portal === 'partner'
              ? 'Join to set up your salon workspace, manage staff & take bookings.'
              : 'Register to discover salons and manage your personal appointments.'}
          </p>
        </div>
      )}

      {step === 'otp' && (
        <div className="mb-6">
          <button
            type="button"
            onClick={() => {
              verificationAttempt.current++;
              setIsSubmitting(false);
              setSignupToken(undefined);
              setStep('email');
              setFormError(null);
              setOtpFieldError(null);
            }}
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Change email</span>
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Enter verification code
          </h1>
          <p className="mt-1.5 text-xs text-muted-foreground sm:text-sm leading-relaxed">
            We sent a 6-digit verification code to{' '}
            <span className="font-semibold text-primary">{email}</span>.
          </p>
        </div>
      )}

      {step === 'details' && (
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Complete your profile
          </h1>
          <p className="mt-1.5 text-xs text-muted-foreground sm:text-sm">
            Enter your name and create a password for your account.
          </p>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between rounded-input border border-border bg-surface-faded p-3 text-xs font-medium text-primary"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span>{formError}</span>
          </div>
          {accountAlreadyExists && (
            <Link
              href={
                portal === 'partner'
                  ? `/partner/login?email=${encodeURIComponent(email.trim().toLowerCase())}`
                  : `/login?email=${encodeURIComponent(email.trim().toLowerCase())}`
              }
              className="font-semibold text-primary underline hover:text-primary/80 shrink-0 ml-2 cursor-pointer"
            >
              Log in
            </Link>
          )}
        </div>
      )}

      {step === 'email' && (
        <RegisterEmailStepForm
          email={email}
          emailFieldError={emailFieldError}
          hasFormError={Boolean(formError)}
          isSubmitting={isSubmitting}
          onEmailChange={(val) => {
            setEmail(val);
            if (formError) setFormError(null);
            if (emailFieldError) setEmailFieldError(null);
          }}
          onSubmit={handleEmailSubmit}
        />
      )}

      {step === 'otp' && (
        <RegisterOtpStepForm
          otp={otp}
          otpFieldError={otpFieldError}
          resendCooldown={resendCooldown}
          isSubmitting={isSubmitting}
          otpInputRefs={otpInputRefs}
          onOtpChange={handleOtpChange}
          onOtpKeyDown={handleOtpKeyDown}
          onOtpPaste={handleOtpPaste}
          onResendCode={handleResendCode}
          onSubmit={handleOtpSubmit}
        />
      )}

      {step === 'details' && (
        <RegisterDetailsStepForm
          email={email}
          register={register}
          formErrors={formErrors}
          isRegistering={isRegistering}
          onClearFormError={() => {
            if (formError) setFormError(null);
          }}
          onSubmit={handleSubmit(onRegisterDetailsSubmit)}
        />
      )}

      <div className="mt-5 text-center text-xs text-muted-foreground">
        Already have an account?{' '}
        <Link
          href={portal === 'partner' ? '/partner/login' : '/login'}
          className="font-semibold text-primary hover:underline underline-offset-4"
        >
          Log in
        </Link>
      </div>

      <div className="mt-4 pt-4 border-t border-border text-center text-xs text-muted-foreground">
        {portal === 'partner' ? (
          <span>
            Looking to book an appointment as a client?{' '}
            <Link href="/" className="font-semibold text-primary hover:underline">
              Marketplace
            </Link>
            {' · '}
            <Link href="/register" className="font-semibold text-primary hover:underline">
              Client registration
            </Link>
          </span>
        ) : (
          <span>
            Are you a salon or wellness business?{' '}
            <Link href="/for-business" className="font-semibold text-primary hover:underline">
              Salon for Business
            </Link>
            {' · '}
            <Link href="/partner/register" className="font-semibold text-primary hover:underline">
              Partner registration
            </Link>
          </span>
        )}
      </div>
    </AuthShell>
  );
}
