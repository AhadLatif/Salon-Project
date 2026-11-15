'use client';

import { Button, Input } from '@salon/ui';
import type { ClipboardEvent, FormEvent, KeyboardEvent, MutableRefObject } from 'react';

const OTP_SLOT_KEYS = ['otp-0', 'otp-1', 'otp-2', 'otp-3', 'otp-4', 'otp-5'] as const;

interface RegisterEmailStepFormProps {
  email: string;
  emailFieldError: string | null;
  hasFormError: boolean;
  isSubmitting: boolean;
  onEmailChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
}

export function RegisterEmailStepForm({
  email,
  emailFieldError,
  hasFormError,
  isSubmitting,
  onEmailChange,
  onSubmit,
}: RegisterEmailStepFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="register-email" className="text-xs font-medium text-gray-700">
          Email address
        </label>
        <Input
          id="register-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          aria-invalid={Boolean(emailFieldError || hasFormError) || undefined}
          aria-describedby={emailFieldError ? 'register-email-error' : undefined}
          className="h-11 rounded-input text-sm"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          autoFocus
        />
        {emailFieldError && (
          <p id="register-email-error" role="alert" className="text-xs font-medium text-danger">
            {emailFieldError}
          </p>
        )}
      </div>

      <div className="pt-2">
        <Button
          type="submit"
          className="w-full sm:h-12 rounded-btn"
          size="lg"
          disabled={isSubmitting || !email.trim()}
        >
          {isSubmitting ? 'Sending verification code…' : 'Continue'}
        </Button>
      </div>

      <div className="relative my-3.5">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-gray-200" />
        </div>
        <div className="relative flex justify-center text-2xs tracking-widest uppercase">
          <span className="bg-surface px-3 text-gray-400">or</span>
        </div>
      </div>

      <Button type="button" variant="outline" className="w-full sm:h-12 rounded-btn" size="lg">
        <svg className="h-4 w-4" viewBox="0 0 488 512" fill="currentColor" aria-hidden="true">
          <path d="M488 261.8C488 403.3 391.1 504 248 504 110.8 504 0 393.2 0 256S110.8 8 248 8c66.8 0 123 24.5 166.3 64.9l-67.5 64.9C258.5 52.6 94.3 116.6 94.3 256c0 86.5 69.1 156.6 153.7 156.6 98.2 0 135-70.4 140.8-106.9H248v-85.3h236.1c2.3 12.7 3.9 24.9 3.9 41.4z" />
        </svg>
        Register with Google
      </Button>
    </form>
  );
}

interface RegisterOtpStepFormProps {
  otp: string[];
  otpFieldError: string | null;
  resendCooldown: number;
  isSubmitting: boolean;
  otpInputRefs: MutableRefObject<(HTMLInputElement | null)[]>;
  onOtpChange: (index: number, value: string) => void;
  onOtpKeyDown: (index: number, event: KeyboardEvent<HTMLInputElement>) => void;
  onOtpPaste: (event: ClipboardEvent<HTMLInputElement>) => void;
  onResendCode: () => void;
  onSubmit: (event: FormEvent) => void;
}

export function RegisterOtpStepForm({
  otp,
  otpFieldError,
  resendCooldown,
  isSubmitting,
  otpInputRefs,
  onOtpChange,
  onOtpKeyDown,
  onOtpPaste,
  onResendCode,
  onSubmit,
}: RegisterOtpStepFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="space-y-2">
        <span className="block text-xs font-medium text-gray-700">6-digit code</span>
        <div className="flex items-center justify-between gap-2">
          {OTP_SLOT_KEYS.map((slotKey, idx) => (
            <input
              key={slotKey}
              ref={(el) => {
                otpInputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={1}
              value={otp[idx] || ''}
              aria-invalid={Boolean(otpFieldError) || undefined}
              aria-describedby={otpFieldError ? 'register-otp-error' : undefined}
              onChange={(e) => onOtpChange(idx, e.target.value)}
              onKeyDown={(e) => onOtpKeyDown(idx, e)}
              onPaste={onOtpPaste}
              className={`h-12 w-11 sm:h-13 sm:w-12 text-center text-xl font-bold rounded-input border bg-surface text-primary shadow-sm transition-[border-color,background-color,box-shadow] duration-150 ease-out focus:border-primary focus:outline-none ${
                otp[idx] ? 'border-primary/60 bg-surface-faded' : 'border-border'
              }`}
              aria-label={`Digit ${idx + 1}`}
            />
          ))}
        </div>
        {otpFieldError && (
          <p id="register-otp-error" role="alert" className="text-xs font-medium text-danger">
            {otpFieldError}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between pt-1 text-xs">
        <span className="text-muted-foreground">Didn&apos;t receive a code?</span>
        {resendCooldown > 0 ? (
          <span className="text-muted-foreground font-medium">Resend in {resendCooldown}s</span>
        ) : (
          <button
            type="button"
            onClick={onResendCode}
            disabled={isSubmitting}
            className="font-semibold text-primary hover:underline cursor-pointer disabled:opacity-50"
          >
            Resend code
          </button>
        )}
      </div>

      <div className="pt-2">
        <Button
          type="submit"
          className="w-full sm:h-12 rounded-btn"
          size="lg"
          disabled={isSubmitting || otp.join('').length < 6}
        >
          {isSubmitting ? 'Verifying code…' : 'Verify code'}
        </Button>
      </div>
    </form>
  );
}
