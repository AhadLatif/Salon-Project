'use client';

import { Button } from '@salon/ui';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import type { CapabilityPolicy } from '../access-policy';
import { useCapability } from '../hooks';

export interface PermissionGateProps {
  requiredPermission?: CapabilityPolicy;
  policy?: CapabilityPolicy;
  children: ReactNode;
  fallback?: ReactNode;
  redirectTo?: string;
  title?: string;
  description?: string;
}

export function PermissionGate({
  requiredPermission,
  policy,
  children,
  fallback,
  redirectTo = '/partner/calendar',
  title = 'Access Restricted',
  description = "You don't have permission to access this section.",
}: PermissionGateProps) {
  const router = useRouter();
  const effectivePolicy = policy ?? requiredPermission;
  const { allowed, status, isFetching, refetch } = useCapability(effectivePolicy);
  const redirectedRef = useRef(false);

  useEffect(() => {
    if (status === 'denied' && !allowed && !fallback && !redirectedRef.current) {
      redirectedRef.current = true;
      const message = description || `${title}: Redirected to your workspace.`;
      toast.info(message);
      router.replace(redirectTo);
    }
  }, [status, allowed, fallback, redirectTo, title, description, router]);

  if (status === 'loading') {
    return (
      <div
        role="status"
        aria-label="Checking access permissions"
        className="flex min-h-[50vh] items-center justify-center py-16"
      >
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
          <p className="text-xs font-medium text-muted-foreground">Loading workspace…</p>
        </div>
      </div>
    );
  }

  if (allowed) {
    return <>{children}</>;
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-center">
        <p role="alert" className="text-sm font-semibold text-primary">
          We couldn’t check your workspace permissions.
        </p>
        <Button
          type="button"
          variant="outline"
          disabled={isFetching}
          onClick={() => void refetch()}
        >
          {isFetching ? 'Checking permissions…' : 'Try again'}
        </Button>
      </div>
    );
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  // Graceful redirection in progress — render nothing rather than a hostile lock screen
  return null;
}
