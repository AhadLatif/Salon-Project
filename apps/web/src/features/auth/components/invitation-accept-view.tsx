'use client';

import { Button, Card } from '@salon/ui';
import { AlertCircle, AlertTriangle, Building2, LogOut, Mail, Shield } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  type AcceptInvitationPayload,
  AuthApiError,
  type InspectedInvitation,
  InvitationSessionConflictError,
  inspectInvitationRequest,
} from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import { ExistingUserAcceptForm, NewUserAcceptForm } from './invitation-accept-forms';

interface InvitationAcceptViewProps {
  token: string | null;
  initialInvitation?: InspectedInvitation | null;
}

export function InvitationAcceptView({
  token,
  initialInvitation = null,
}: InvitationAcceptViewProps) {
  const router = useRouter();
  const { partnerSession, clientSession, acceptInvitation, logout } = useSession();

  const [loading, setLoading] = useState(!initialInvitation);
  const [invitation, setInvitation] = useState<InspectedInvitation | null>(initialInvitation);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [conflictAcknowledged, setConflictAcknowledged] = useState(false);
  const [serverSessionConflict, setServerSessionConflict] = useState(false);
  const [isSigningOutConflict, setIsSigningOutConflict] = useState(false);

  useEffect(() => {
    if (initialInvitation) {
      setLoading(false);
      setInvitation(initialInvitation);
      return;
    }
    if (!token) {
      setLoading(false);
      setInspectError('No invitation token was provided in the link.');
      return;
    }

    let isMounted = true;
    (async () => {
      try {
        setLoading(true);
        const data = await inspectInvitationRequest(token);
        if (isMounted) {
          setInvitation(data);
          setInspectError(null);
        }
      } catch (err: unknown) {
        if (isMounted) {
          const msg =
            err instanceof AuthApiError
              ? err.message
              : 'This invitation token is invalid or has expired.';
          setInspectError(msg);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [token, initialInvitation]);

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-surface p-4">
        <Card className="w-full max-w-md p-8 text-center space-y-4 rounded-card border-border shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-faded border border-border animate-pulse">
            <Building2 className="h-6 w-6 text-muted-foreground animate-spin" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-primary">Verifying invitation</h2>
            <p className="text-xs text-muted-foreground">
              Please wait while we verify your team invitation…
            </p>
          </div>
        </Card>
      </div>
    );
  }

  if (inspectError || !invitation) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-surface p-4">
        <Card className="w-full max-w-md p-8 text-center space-y-6 rounded-card border-border shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-danger-subtle text-danger">
            <AlertCircle className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-primary">Invitation unavailable</h1>
            <p className="text-sm text-muted-foreground">
              {inspectError || 'We were unable to load this invitation.'}
            </p>
          </div>
          <div className="pt-2">
            <Button asChild className="w-full rounded-btn">
              <Link href="/partner/login">Go to Partner Log in</Link>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const activeSessionUser =
    partnerSession.status === 'authenticated' && partnerSession.user
      ? partnerSession.user
      : clientSession.status === 'authenticated' && clientSession.user
        ? clientSession.user
        : null;

  const hasEmailConflict = Boolean(
    activeSessionUser &&
      activeSessionUser.email.trim().toLowerCase() !== invitation.email.trim().toLowerCase(),
  );

  async function acceptWithConfirmation(payload: AcceptInvitationPayload) {
    try {
      return await acceptInvitation({
        ...payload,
        confirmSessionSwitch: conflictAcknowledged || undefined,
      });
    } catch (error) {
      if (error instanceof InvitationSessionConflictError) {
        setConflictAcknowledged(false);
        setServerSessionConflict(true);
      }
      throw error;
    }
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-surface p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-lg space-y-6">
        {/* Workspace Brand / Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-card bg-primary text-white shadow-md">
            <Building2 className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Join {invitation.businessName}
          </h1>
          <p className="text-sm text-muted-foreground">
            You have been invited to join the team on Salon Platform.
          </p>
        </div>

        {/* Invitation Summary Card */}
        <Card className="p-5 rounded-card border-border bg-surface-faded/50 space-y-3.5 shadow-sm">
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <Mail className="h-4 w-4" />
              Email address
            </span>
            <span className="font-semibold text-primary">{invitation.email}</span>
          </div>
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <Shield className="h-4 w-4" />
              Assigned role
            </span>
            <span className="font-semibold text-primary capitalize">{invitation.roleName}</span>
          </div>
        </Card>

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-input border border-danger/40 bg-danger-subtle p-3.5 text-xs font-medium text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Active Session Conflict Gate (Nov 5 Finding 2 / CHECKLIST-02) */}
        {(hasEmailConflict || serverSessionConflict) && !conflictAcknowledged ? (
          <Card
            role="alert"
            className="p-6 sm:p-8 rounded-card border-border bg-surface space-y-5 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger-subtle text-danger">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-bold text-primary">Active session conflict</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {hasEmailConflict && activeSessionUser
                    ? `You are currently signed in as ${activeSessionUser.email}.`
                    : 'This browser is signed in to another account.'}{' '}
                  This invitation is for{' '}
                  <span className="font-semibold text-primary">{invitation.email}</span>. Accepting
                  this invitation will sign you out of your current workspace and switch this
                  browser to <span className="font-semibold text-primary">{invitation.email}</span>.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <Button
                type="button"
                disabled={isSigningOutConflict}
                onClick={async () => {
                  setIsSigningOutConflict(true);
                  try {
                    await logout('partner');
                    setConflictAcknowledged(true);
                  } finally {
                    setIsSigningOutConflict(false);
                  }
                }}
                className="w-full h-11 gap-2 rounded-btn"
              >
                <LogOut className="h-4 w-4" />
                <span>
                  {isSigningOutConflict
                    ? 'Signing out current session…'
                    : `Sign out & continue as ${invitation.email}`}
                </span>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isSigningOutConflict}
                onClick={() => {
                  setConflictAcknowledged(true);
                }}
                className="w-full h-10 rounded-btn text-xs"
              >
                Switch account when accepting
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="p-6 sm:p-8 rounded-card border-border shadow-sm space-y-4">
            {hasEmailConflict && activeSessionUser && (
              <div className="rounded-input border border-border bg-surface-faded p-3 text-xs text-muted-foreground">
                Switching from{' '}
                <span className="font-semibold text-primary">{activeSessionUser.email}</span> to{' '}
                <span className="font-semibold text-primary">{invitation.email}</span> upon
                acceptance.
              </div>
            )}
            {invitation.requiresPasswordSetup ? (
              <NewUserAcceptForm
                token={token as string}
                businessName={invitation.businessName}
                defaultFirstName={invitation.firstName}
                defaultLastName={invitation.lastName}
                onSubmitError={setSubmitError}
                onAccept={acceptWithConfirmation}
                onSuccess={() => {
                  toast.success(`Welcome to ${invitation.businessName}!`);
                  router.push('/partner/dashboard');
                  router.refresh();
                }}
              />
            ) : (
              <ExistingUserAcceptForm
                token={token as string}
                businessName={invitation.businessName}
                onSubmitError={setSubmitError}
                onAccept={acceptWithConfirmation}
                onSuccess={() => {
                  toast.success(`Welcome to ${invitation.businessName}!`);
                  router.push('/partner/dashboard');
                  router.refresh();
                }}
              />
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
