'use client';

import { Button, Input } from '@salon/ui';
import { Clock, Info, Loader2, Lock, Mail, X } from 'lucide-react';
import type { FieldErrors, UseFormRegister, UseFormSetValue } from 'react-hook-form';
import { toast } from 'sonner';
import { useCancelStaffInvitation, useResendStaffInvitation } from '../hooks';
import type { StaffMemberDetail } from '../types';
import type { StaffProfileFormValues } from './staff-editor-schema';

interface StaffEmailSectionProps {
  register: UseFormRegister<StaffProfileFormValues>;
  setValue: UseFormSetValue<StaffProfileFormValues>;
  errors: FieldErrors<StaffProfileFormValues>;
  isEditing?: boolean;
  member?: StaffMemberDetail | null;
  displayName?: string;
}

export function StaffEmailSection({
  register,
  setValue,
  errors,
  isEditing = true,
  member,
  displayName = 'This team member',
}: StaffEmailSectionProps) {
  const resendMutation = useResendStaffInvitation();
  const cancelMutation = useCancelStaffInvitation();

  async function handleResendInvite() {
    if (!member?.id) return;
    try {
      await resendMutation.mutateAsync({ staffMemberId: member.id });
      toast.success('Invitation email resent successfully');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to resend invitation';
      toast.error(msg);
    }
  }

  async function handleCancelInvite() {
    if (!member?.id) return;
    try {
      await cancelMutation.mutateAsync({ staffMemberId: member.id });
      setValue('email', '');
      toast.success('Invitation cancelled. Team member is now schedule-only.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to cancel invitation';
      toast.error(msg);
    }
  }

  // 1. New Staff Member Creation Form
  if (!isEditing) {
    return (
      <div className="space-y-2 sm:col-span-2">
        <label htmlFor="email" className="text-sm font-semibold text-primary">
          Email address
        </label>
        <Input
          id="email"
          type="email"
          {...register('email')}
          aria-invalid={Boolean(errors.email)}
          placeholder="sarah@salon.com (optional)"
          className="h-11 text-sm rounded-input"
        />
        {errors.email && <p className="text-xs text-danger">{errors.email.message}</p>}
        <p className="text-xs text-muted-foreground">
          Enter an email to send a workspace invitation, or leave empty for a schedule-only profile
          (no login access).
        </p>
      </div>
    );
  }

  // 2. Active Member: Account owned by user
  if (member?.invitationStatus === 'active') {
    return (
      <div className="space-y-3 sm:col-span-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor="email"
            className="text-sm font-semibold text-primary flex items-center gap-1.5"
          >
            <span>Email address</span>
            <Lock className="h-3.5 w-3.5 text-muted-foreground" />
          </label>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill text-2xs font-semibold bg-surface-faded border border-border text-muted-foreground">
            <Lock className="h-3 w-3" />
            Managed by team member
          </span>
        </div>
        <Input
          id="email"
          type="email"
          disabled
          value={member.email ?? ''}
          className="h-11 text-sm rounded-input bg-surface-faded cursor-not-allowed opacity-75"
        />
        <div className="p-3.5 rounded-card border border-border bg-surface-faded/60 space-y-2 text-xs">
          <div className="flex items-start gap-2 text-primary font-semibold">
            <Info className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
            <span>Why can&apos;t this email be edited?</span>
          </div>
          <p className="text-muted-foreground pl-6 leading-relaxed">
            This email is connected to {displayName}&apos;s personal platform login. For account
            security and privacy, workspace managers cannot modify another user&apos;s login
            credentials.
          </p>
          <div className="pl-6 pt-1 space-y-1.5 text-muted-foreground">
            <p>
              • <strong>Email changes:</strong> Login email is verified at registration and tied to
              the team member&apos;s personal account.
            </p>
            <p>
              • <strong>If replaced:</strong> Deactivate or archive this profile from the actions
              menu and add the new team member.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 3. Pending Invitation: Waiting for member acceptance
  if (member?.invitationStatus === 'invited') {
    return (
      <div className="space-y-3 sm:col-span-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="email" className="text-sm font-semibold text-primary">
              Email address
            </label>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill text-2xs font-semibold border border-warning/40 bg-surface-faded text-warning">
              <Clock className="h-3 w-3" />
              Invitation pending
            </span>
          </div>
          <Input
            id="email"
            type="email"
            {...register('email')}
            aria-invalid={Boolean(errors.email)}
            className="h-11 text-sm rounded-input"
          />
          {errors.email && <p className="text-xs text-danger">{errors.email.message}</p>}
          <p className="text-xs text-muted-foreground">
            Typo in the email? Update it here and click Save to send an invitation to the correct
            address.
          </p>
        </div>

        <div className="p-3.5 rounded-card border border-warning/30 bg-surface-faded flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-start gap-2.5">
            <Clock className="h-4 w-4 text-warning shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-primary">Awaiting team member acceptance</p>
              <p className="text-xs text-muted-foreground">
                Sent to <span className="font-medium text-primary">{member.email}</span>. The invite
                link expires in 7 days.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={cancelMutation.isPending || resendMutation.isPending}
              onClick={handleCancelInvite}
              className="h-8 px-3 text-xs rounded-btn text-danger hover:text-danger hover:bg-danger-subtle border-border"
            >
              {cancelMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  Cancelling…
                </>
              ) : (
                <>
                  <X className="h-3.5 w-3.5 mr-1.5" />
                  Cancel invite
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={resendMutation.isPending || cancelMutation.isPending}
              onClick={handleResendInvite}
              className="h-8 px-3 text-xs rounded-btn"
            >
              {resendMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  Resending…
                </>
              ) : (
                <>
                  <Mail className="h-3.5 w-3.5 mr-1.5" />
                  Resend invite
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // 4. Schedule-Only Member: No login access
  return (
    <div className="space-y-2 sm:col-span-2">
      <label htmlFor="email" className="text-sm font-semibold text-primary">
        Email address
      </label>
      <Input
        id="email"
        type="email"
        {...register('email')}
        aria-invalid={Boolean(errors.email)}
        placeholder="sarah@salon.com (optional)"
        className="h-11 text-sm rounded-input"
      />
      {errors.email && <p className="text-xs text-danger">{errors.email.message}</p>}
      <p className="text-xs text-muted-foreground">
        Schedule-only member. Enter an email address and save to invite them to access the partner
        portal.
      </p>
    </div>
  );
}
