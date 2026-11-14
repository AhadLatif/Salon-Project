'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Input } from '@salon/ui';
import { Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { AuthApiError, changePasswordRequest } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import { type ChangePasswordFormValues, changePasswordFormSchema } from '../schema';

export function AccountSecurityCard() {
  const { portal } = useSession();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    mode: 'onBlur',
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    setServerError(null);
    try {
      await changePasswordRequest(
        {
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        },
        portal,
      );

      reset({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });

      toast.success('Password updated successfully', {
        description: 'Your account security credentials have been updated.',
      });
    } catch (err) {
      if (err instanceof AuthApiError) {
        if (err.status === 401) {
          setError('currentPassword', {
            type: 'server',
            message: err.message || 'Current password is incorrect',
          });
        } else if (err.details && Object.keys(err.details).length > 0) {
          if (err.details.currentPassword) {
            setError('currentPassword', { type: 'server', message: err.details.currentPassword });
          }
          if (err.details.newPassword) {
            setError('newPassword', { type: 'server', message: err.details.newPassword });
          }
        } else {
          setServerError(err.message);
        }
      } else {
        setServerError('Failed to update password. Please check your credentials and try again.');
      }
    }
  };

  return (
    <div className="rounded-card border border-border bg-surface p-6 sm:p-8 shadow-sm space-y-8">
      {/* Header Info */}
      <div className="flex items-start sm:items-center gap-4 pb-6 border-b border-border">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-faded border border-border text-primary shadow-sm">
          <KeyRound className="h-6 w-6 text-primary" />
        </div>
        <div className="space-y-0.5">
          <h2 className="text-base font-bold text-primary">Account password</h2>
          <p className="text-xs text-muted-foreground">
            Change your password to maintain high account security across all devices.
          </p>
        </div>
      </div>

      {serverError && (
        <div
          role="alert"
          className="rounded-input border border-danger/30 bg-danger-subtle p-3.5 text-xs text-danger font-medium"
        >
          {serverError}
        </div>
      )}

      {/* Change Password Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {/* Current Password */}
        <div className="space-y-1.5">
          <label htmlFor="current-password" className="text-xs font-semibold text-primary">
            Current password <span className="text-danger">*</span>
          </label>
          <div className="relative">
            <Input
              id="current-password"
              type={showCurrentPassword ? 'text' : 'password'}
              placeholder="Enter current password"
              className="rounded-input text-xs pr-10"
              aria-invalid={Boolean(errors.currentPassword)}
              {...register('currentPassword')}
            />
            <button
              type="button"
              onClick={() => setShowCurrentPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors cursor-pointer"
              aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
            >
              {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.currentPassword && (
            <p role="alert" className="text-xs text-danger">
              {errors.currentPassword.message}
            </p>
          )}
        </div>

        {/* New Password */}
        <div className="space-y-1.5">
          <label htmlFor="new-password" className="text-xs font-semibold text-primary">
            New password <span className="text-danger">*</span>
          </label>
          <div className="relative">
            <Input
              id="new-password"
              type={showNewPassword ? 'text' : 'password'}
              placeholder="At least 8 characters"
              className="rounded-input text-xs pr-10"
              aria-invalid={Boolean(errors.newPassword)}
              {...register('newPassword')}
            />
            <button
              type="button"
              onClick={() => setShowNewPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors cursor-pointer"
              aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
            >
              {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.newPassword && (
            <p role="alert" className="text-xs text-danger">
              {errors.newPassword.message}
            </p>
          )}
        </div>

        {/* Confirm New Password */}
        <div className="space-y-1.5">
          <label htmlFor="confirm-password" className="text-xs font-semibold text-primary">
            Confirm new password <span className="text-danger">*</span>
          </label>
          <div className="relative">
            <Input
              id="confirm-password"
              type={showConfirmPassword ? 'text' : 'password'}
              placeholder="Re-enter new password"
              className="rounded-input text-xs pr-10"
              aria-invalid={Boolean(errors.confirmPassword)}
              {...register('confirmPassword')}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors cursor-pointer"
              aria-label={
                showConfirmPassword ? 'Hide confirmed password' : 'Show confirmed password'
              }
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.confirmPassword && (
            <p role="alert" className="text-xs text-danger">
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        {/* Password Strength Guidelines */}
        <div className="rounded-card border border-border bg-surface-faded/50 p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span>Password requirements:</span>
          </div>
          <ul className="text-2xs text-muted-foreground space-y-1 list-disc list-inside">
            <li>Minimum of 8 characters in length</li>
            <li>Must not match your current password</li>
            <li>We recommend using a mix of letters, numbers, and symbols</li>
          </ul>
        </div>

        {/* Action Button */}
        <div className="pt-4 border-t border-border flex items-center justify-end">
          <Button
            type="submit"
            disabled={isSubmitting || !isDirty}
            className="rounded-btn font-semibold text-xs h-9 px-5 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                <span>Updating password...</span>
              </>
            ) : (
              <span>Update password</span>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
