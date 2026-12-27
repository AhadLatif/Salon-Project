'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@salon/ui';
import { Lock } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { changePasswordRequest } from '@/features/auth/api';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type PasswordFormValues = z.infer<typeof passwordSchema>;

interface ClientPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ClientPasswordDialog({ open, onOpenChange }: ClientPasswordDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    mode: 'onBlur',
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      reset();
      setServerError(null);
    }
    onOpenChange(nextOpen);
  };

  const onSubmit = async (values: PasswordFormValues) => {
    setServerError(null);
    try {
      await changePasswordRequest(
        {
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        },
        'client',
      );
      toast.success('Password updated successfully');
      handleClose(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update password';
      setServerError(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="space-y-2">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-input border border-border bg-surface-faded text-primary">
              <Lock className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <DialogTitle className="text-base font-bold text-primary">
                Update password
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Enter your current password and choose a new password (minimum 8 characters).
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {serverError && (
            <div
              role="alert"
              className="rounded-input border border-danger/40 bg-danger-subtle p-3 text-xs font-medium text-danger"
            >
              {serverError}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="client-current-password" className="text-xs font-semibold text-primary">
              Current password
            </label>
            <input
              id="client-current-password"
              type="password"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.currentPassword)}
              {...register('currentPassword')}
              className="h-10 w-full rounded-input border border-border bg-surface px-3 text-xs text-primary focus:border-primary focus:outline-none"
            />
            {errors.currentPassword && (
              <p className="text-xs text-danger">{errors.currentPassword.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="client-new-password" className="text-xs font-semibold text-primary">
              New password
            </label>
            <input
              id="client-new-password"
              type="password"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.newPassword)}
              {...register('newPassword')}
              className="h-10 w-full rounded-input border border-border bg-surface px-3 text-xs text-primary focus:border-primary focus:outline-none"
            />
            {errors.newPassword && (
              <p className="text-xs text-danger">{errors.newPassword.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="client-confirm-password" className="text-xs font-semibold text-primary">
              Confirm new password
            </label>
            <input
              id="client-confirm-password"
              type="password"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              {...register('confirmPassword')}
              className="h-10 w-full rounded-input border border-border bg-surface px-3 text-xs text-primary focus:border-primary focus:outline-none"
            />
            {errors.confirmPassword && (
              <p className="text-xs text-danger">{errors.confirmPassword.message}</p>
            )}
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose(false)}
              className="rounded-btn h-10 px-4 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="rounded-btn h-10 px-5 bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
            >
              {isSubmitting ? 'Updating…' : 'Update password'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
