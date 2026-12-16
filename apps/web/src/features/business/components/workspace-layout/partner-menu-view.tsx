'use client';

import { usePathname } from 'next/navigation';
import { useMemo } from 'react';
import { useSession } from '@/features/auth/session';
import { useMyPermissions } from '@/features/rbac';
import { useActiveBusiness } from '../../context';
import { type HubBlock, HubRenderer, type HubResolveContext, resolveHubBlocks } from '../hub';
import { PartnerAccountMenu } from './partner-account-menu';
import { DEFAULT_PARTNER_MENU_BLOCKS } from './partner-menu.config';
import { PartnerWorkspaceSwitchers } from './partner-workspace-switchers';

export interface PartnerMenuViewProps {
  /** Optional custom blocks override for extensibility or testing. */
  blocks?: readonly HubBlock[];
  /** Optional custom action handler passed to HubRenderer. */
  onAction?: (actionId: string) => void;
}

export function PartnerMenuView({
  blocks = DEFAULT_PARTNER_MENU_BLOCKS,
  onAction,
}: PartnerMenuViewProps) {
  const pathname = usePathname();
  const { partnerSession } = useSession();
  const { activeBusiness, businesses, activeBranch, branches } = useActiveBusiness();
  const {
    data: myPermissions,
    isLoading: isPermissionsLoading,
    isError: isPermissionsError,
  } = useMyPermissions();

  const resolveContext = useMemo<HubResolveContext>(
    () => ({
      activeBusiness,
      businesses,
      activeBranch,
      branches,
      user: partnerSession.user,
      pathname,
      permissionContext: myPermissions
        ? {
            isOwner: myPermissions.isOwner,
            permissions: myPermissions.permissions,
          }
        : null,
    }),
    [
      activeBusiness,
      businesses,
      activeBranch,
      branches,
      partnerSession.user,
      pathname,
      myPermissions,
    ],
  );

  const resolvedBlocks = useMemo(
    () => resolveHubBlocks(blocks, resolveContext),
    [blocks, resolveContext],
  );

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      {/* Top Bar matching mobile-05-more-menu-grid rhythm: switchers left, canonical account menu right */}
      <header className="flex items-center justify-between gap-3 md:hidden">
        <PartnerWorkspaceSwitchers density="mobile-header" />
        <PartnerAccountMenu triggerSize="touch" />
      </header>

      <div className="space-y-1 px-0.5">
        <h1 className="text-xl md:text-2xl font-bold tracking-tight text-primary text-balance">
          Workspace menu
        </h1>
        {activeBusiness ? (
          <p className="text-xs text-muted-foreground text-pretty">
            {activeBusiness.name}
            {activeBranch ? ` · ${activeBranch.name}` : ''}
          </p>
        ) : null}
      </div>

      {isPermissionsError ? (
        <div
          role="alert"
          className="rounded-card border border-danger/30 bg-danger-subtle px-4 py-3 text-xs font-medium text-danger"
        >
          Workspace permissions could not be verified. Account options remain available in the menu
          above.
        </div>
      ) : null}

      {isPermissionsLoading && !myPermissions ? (
        <div
          role="status"
          aria-label="Loading workspace options"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3"
        >
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="h-26 animate-pulse rounded-card border border-gray-200/80 bg-surface"
            />
          ))}
        </div>
      ) : (
        <HubRenderer blocks={resolvedBlocks} onAction={onAction} />
      )}
    </div>
  );
}
