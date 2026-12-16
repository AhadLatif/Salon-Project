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
          readOnly={isSubmitting}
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
        <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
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
              className={`h-12 w-full min-w-0 sm:h-13 text-center text-xl font-bold rounded-input border bg-surface text-primary shadow-sm transition-[border-color,background-color,box-shadow] duration-150 ease-out focus:border-primary focus:outline-none ${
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
