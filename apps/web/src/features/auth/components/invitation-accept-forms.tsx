'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Input } from '@salon/ui';
import { CheckCircle2, UserCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { AuthApiError } from '@/features/auth/api';
import {
  type AcceptInvitationExistingUserValues,
  type AcceptInvitationNewUserValues,
  acceptInvitationExistingUserSchema,
  acceptInvitationNewUserSchema,
} from '@/features/auth/schemas';

// Subform for existing users
export function ExistingUserAcceptForm({
  token,
  businessName,
  onSubmitError,
  onAccept,
  onSuccess,
}: {
  token: string;
  businessName: string;
  onSubmitError: (msg: string | null) => void;
  onAccept: (payload: { token: string; password?: string }) => Promise<unknown>;
  onSuccess: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AcceptInvitationExistingUserValues>({
    resolver: zodResolver(acceptInvitationExistingUserSchema),
    mode: 'onBlur',
    defaultValues: { password: '' },
  });

  async function onSubmit(values: AcceptInvitationExistingUserValues) {
    onSubmitError(null);
    try {
      await onAccept({
        token,
        password: values.password,
      });
      onSuccess();
    } catch (err: unknown) {
      const msg =
        err instanceof AuthApiError
          ? err.message
          : 'Failed to accept invitation. Please check your password.';
      onSubmitError(msg);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="space-y-1">
        <h2 className="text-base font-bold text-primary">Confirm your account</h2>
        <p className="text-xs text-muted-foreground">
          Enter your current Salon Platform password to link your account to {businessName}.
        </p>
      </div>

      <div className="space-y-1.5 pt-2">
        <label htmlFor="password" className="text-xs font-semibold text-primary">
          Password <span className="text-danger">*</span>
        </label>
        <Input
          id="password"
          type="password"
          {...register('password')}
          aria-invalid={Boolean(errors.password)}
          placeholder="••••••••"
          className="h-11 rounded-input"
        />
        {errors.password && <p className="text-xs text-danger">{errors.password.message}</p>}
      </div>

      <Button type="submit" disabled={isSubmitting} className="w-full h-11 rounded-btn mt-2">
        {isSubmitting ? (
          'Joining Workspace…'
        ) : (
          <span className="flex items-center justify-center gap-2">
            <UserCheck className="h-4 w-4" />
            <span>Accept & Join Team</span>
          </span>
        )}
      </Button>
    </form>
  );
}

// Subform for new users creating an account
export function NewUserAcceptForm({
  token,
  businessName,
  defaultFirstName = '',
  defaultLastName = '',
  onSubmitError,
  onAccept,
  onSuccess,
}: {
  token: string;
  businessName: string;
  defaultFirstName?: string;
  defaultLastName?: string;
  onSubmitError: (msg: string | null) => void;
  onAccept: (payload: {
    token: string;
    password?: string;
    firstName?: string;
    lastName?: string;
  }) => Promise<unknown>;
  onSuccess: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AcceptInvitationNewUserValues>({
    resolver: zodResolver(acceptInvitationNewUserSchema),
    mode: 'onBlur',
    defaultValues: {
      firstName: defaultFirstName,
      lastName: defaultLastName,
      password: '',
      confirmPassword: '',
    },
  });

  async function onSubmit(values: AcceptInvitationNewUserValues) {
    onSubmitError(null);
    try {
      await onAccept({
        token,
        password: values.password,
        firstName: values.firstName,
        lastName: values.lastName,
      });
      onSuccess();
    } catch (err: unknown) {
      const msg =
        err instanceof AuthApiError
          ? err.message
          : 'Failed to create your account. Please check your inputs and try again.';
      onSubmitError(msg);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="space-y-1">
        <h2 className="text-base font-bold text-primary">Set up your profile</h2>
        <p className="text-xs text-muted-foreground">
          Create your login credentials to access the {businessName} partner workspace.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
        <div className="space-y-1.5">
          <label htmlFor="firstName" className="text-xs font-semibold text-primary">
            First name <span className="text-danger">*</span>
          </label>
          <Input
            id="firstName"
            {...register('firstName')}
            aria-invalid={Boolean(errors.firstName)}
            placeholder="Sarah"
            className="h-11 rounded-input"
          />
          {errors.firstName && <p className="text-xs text-danger">{errors.firstName.message}</p>}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="lastName" className="text-xs font-semibold text-primary">
            Last name <span className="text-danger">*</span>
          </label>
          <Input
            id="lastName"
            {...register('lastName')}
            aria-invalid={Boolean(errors.lastName)}
            placeholder="Jenkins"
            className="h-11 rounded-input"
          />
          {errors.lastName && <p className="text-xs text-danger">{errors.lastName.message}</p>}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="new-password" className="text-xs font-semibold text-primary">
          Create password <span className="text-danger">*</span>
        </label>
        <Input
          id="new-password"
          type="password"
          {...register('password')}
          aria-invalid={Boolean(errors.password)}
          placeholder="At least 8 characters"
          className="h-11 rounded-input"
        />
        {errors.password && <p className="text-xs text-danger">{errors.password.message}</p>}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="confirmPassword" className="text-xs font-semibold text-primary">
          Confirm password <span className="text-danger">*</span>
        </label>
        <Input
          id="confirmPassword"
          type="password"
          {...register('confirmPassword')}
          aria-invalid={Boolean(errors.confirmPassword)}
          placeholder="Repeat your password"
          className="h-11 rounded-input"
        />
        {errors.confirmPassword && (
          <p className="text-xs text-danger">{errors.confirmPassword.message}</p>
        )}
      </div>

      <Button type="submit" disabled={isSubmitting} className="w-full h-11 rounded-btn mt-2">
        {isSubmitting ? (
          'Setting up Account…'
        ) : (
          <span className="flex items-center justify-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            <span>Accept & Create Account</span>
          </span>
        )}
      </Button>
    </form>
  );
}
