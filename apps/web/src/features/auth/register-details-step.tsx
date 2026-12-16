'use client';

import { Button, Input } from '@salon/ui';
import { CheckCircle2 } from 'lucide-react';
import type { FormEvent } from 'react';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import type { RegisterValues } from '@/features/auth/schemas';

interface RegisterDetailsStepFormProps {
  email: string;
  register: UseFormRegister<RegisterValues>;
  formErrors: FieldErrors<RegisterValues>;
  isRegistering: boolean;
  onClearFormError: () => void;
  onSubmit: (event: FormEvent) => void;
}

export function RegisterDetailsStepForm({
  email,
  register,
  formErrors,
  isRegistering,
  onClearFormError,
  onSubmit,
}: RegisterDetailsStepFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-3 sm:space-y-3.5" noValidate>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <div className="space-y-1.5">
          <label htmlFor="firstName" className="text-xs font-medium text-gray-700">
            First name
          </label>
          <Input
            id="firstName"
            type="text"
            autoComplete="given-name"
            placeholder="Jane"
            aria-invalid={Boolean(formErrors.firstName) || undefined}
            aria-describedby={formErrors.firstName ? 'firstName-error' : undefined}
            className="h-11 rounded-input text-sm"
            {...register('firstName', {
              onChange: onClearFormError,
            })}
          />
          {formErrors.firstName && (
            <p id="firstName-error" role="alert" className="text-xs font-medium text-danger">
              {formErrors.firstName.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="lastName" className="text-xs font-medium text-gray-700">
            Last name
          </label>
          <Input
            id="lastName"
            type="text"
            autoComplete="family-name"
            placeholder="Doe"
            aria-invalid={Boolean(formErrors.lastName) || undefined}
            aria-describedby={formErrors.lastName ? 'lastName-error' : undefined}
            className="h-11 rounded-input text-sm"
            {...register('lastName', {
              onChange: onClearFormError,
            })}
          />
          {formErrors.lastName && (
            <p id="lastName-error" role="alert" className="text-xs font-medium text-danger">
              {formErrors.lastName.message}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="verified-email" className="text-xs font-medium text-gray-700">
            Verified email address
          </label>
          <span className="inline-flex items-center gap-1 text-2xs font-medium text-gray-900">
            <CheckCircle2 className="h-3 w-3 text-primary" /> Verified
          </span>
        </div>
        <Input
          id="verified-email"
          type="email"
          value={email}
          disabled
          aria-invalid={Boolean(formErrors.email) || undefined}
          aria-describedby={formErrors.email ? 'verified-email-error' : undefined}
          className="h-11 rounded-input text-sm bg-surface-faded cursor-not-allowed opacity-90"
        />
        {formErrors.email && (
          <p id="verified-email-error" role="alert" className="text-xs font-medium text-danger">
            {formErrors.email.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="password" className="text-xs font-medium text-gray-700">
            Password
          </label>
          <span className="text-xs text-muted-foreground">8+ chars</span>
        </div>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          aria-invalid={Boolean(formErrors.password) || undefined}
          aria-describedby={formErrors.password ? 'register-password-error' : undefined}
          className="h-11 rounded-input text-sm"
          {...register('password', {
            onChange: onClearFormError,
          })}
        />
        {formErrors.password && (
          <p id="register-password-error" role="alert" className="text-xs font-medium text-danger">
            {formErrors.password.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="confirmPassword" className="text-xs font-medium text-gray-700">
          Confirm password
        </label>
        <Input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          aria-invalid={Boolean(formErrors.confirmPassword) || undefined}
          aria-describedby={
            formErrors.confirmPassword ? 'register-confirm-password-error' : undefined
          }
          className="h-11 rounded-input text-sm"
          {...register('confirmPassword', {
            onChange: onClearFormError,
          })}
        />
        {formErrors.confirmPassword && (
          <p
            id="register-confirm-password-error"
            role="alert"
            className="text-xs font-medium text-danger"
          >
            {formErrors.confirmPassword.message}
          </p>
        )}
      </div>

      <div className="pt-2">
        <Button
          type="submit"
          className="w-full sm:h-12 rounded-btn"
          size="lg"
          disabled={isRegistering}
        >
          {isRegistering ? 'Creating account…' : 'Create account'}
        </Button>
      </div>
    </form>
  );
}
