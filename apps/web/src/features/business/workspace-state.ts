import type { Branch } from '../branches';
import type { BusinessSummary } from './api';

export interface WorkspacePrefs {
  businessId: string | null;
  branchByBusiness: Record<string, string>;
}

export const EMPTY_WORKSPACE_PREFS: WorkspacePrefs = {
  businessId: null,
  branchByBusiness: {},
};

export function getWorkspacePrefsKey(userId: string): string {
  return `salon_workspace_prefs_${userId}`;
}

/**
 * Purely derives the active business from the authenticated user's memberships
 * and their persisted preference (falling back to the first membership if unset or revoked).
 */
export function resolveActiveBusiness(
  businesses: readonly BusinessSummary[],
  preferredBusinessId: string | null | undefined,
): BusinessSummary | null {
  if (businesses.length === 0) return null;
  if (preferredBusinessId) {
    const matched = businesses.find((b) => b.id === preferredBusinessId);
    if (matched) return matched;
  }
  return businesses[0] ?? null;
}

/**
 * Purely derives the active branch for `activeBusiness` from the authorized branch list.
 *
 * Enforces strict tenant isolation: a branch whose `businessId` does not match
 * `activeBusiness.id` is rejected even if passed in `branches`, preventing cross-tenant
 * header leakage during workspace transitions.
 */
export function resolveActiveBranch(
  activeBusiness: BusinessSummary | null,
  branches: readonly Branch[],
  branchByBusiness: Readonly<Record<string, string>>,
): Branch | null {
  if (!activeBusiness || branches.length === 0) return null;

  const tenantBranches = branches.filter(
    (b) => !b.businessId || b.businessId === activeBusiness.id,
  );
  if (tenantBranches.length === 0) return null;

  const preferredBranchId = branchByBusiness[activeBusiness.id];
  if (preferredBranchId) {
    const matched = tenantBranches.find((b) => b.id === preferredBranchId);
    if (matched) return matched;
  }

  return tenantBranches[0] ?? null;
}

export function applyBusinessSelection(prev: WorkspacePrefs, businessId: string): WorkspacePrefs {
  return {
    ...prev,
    businessId,
  };
}

export function applyBranchSelection(
  prev: WorkspacePrefs,
  businessId: string,
  branchId: string,
): WorkspacePrefs {
  return {
    ...prev,
    branchByBusiness: {
      ...prev.branchByBusiness,
      [businessId]: branchId,
    },
  };
}

export function readWorkspacePrefs(
  userId: string,
  overrideBusinessId?: string | null,
): WorkspacePrefs {
  if (typeof window === 'undefined') {
    return overrideBusinessId
      ? { businessId: overrideBusinessId, branchByBusiness: {} }
      : EMPTY_WORKSPACE_PREFS;
  }

  try {
    const raw = window.localStorage.getItem(getWorkspacePrefsKey(userId));
    if (!raw) {
      return overrideBusinessId
        ? { businessId: overrideBusinessId, branchByBusiness: {} }
        : EMPTY_WORKSPACE_PREFS;
    }

    const parsed = JSON.parse(raw) as Partial<WorkspacePrefs>;
    const storedBranchMap =
      parsed.branchByBusiness &&
      typeof parsed.branchByBusiness === 'object' &&
      !Array.isArray(parsed.branchByBusiness)
        ? (parsed.branchByBusiness as Record<string, string>)
        : {};

    return {
      businessId:
        overrideBusinessId ?? (typeof parsed.businessId === 'string' ? parsed.businessId : null),
      branchByBusiness: storedBranchMap,
    };
  } catch {
    return overrideBusinessId
      ? { businessId: overrideBusinessId, branchByBusiness: {} }
      : EMPTY_WORKSPACE_PREFS;
  }
}

export function writeWorkspacePrefs(userId: string, prefs: WorkspacePrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getWorkspacePrefsKey(userId), JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / private-browsing errors
  }
}

/**
 * Determines whether `/partner/onboarding` should redirect an authenticated user to `/partner/dashboard`.
 * Users who already belong to >= 1 business are redirected UNLESS they explicitly entered `?mode=new`
 * to establish an additional salon business.
 */
export function shouldRedirectFromOnboarding(params: {
  isLoading: boolean;
  isError?: boolean;
  businessCount: number;
  mode: string | null;
}): boolean {
  if (params.isLoading || params.isError) return false;
  if (params.mode === 'new') return false;
  return params.businessCount > 0;
}

/**
 * Determines the destination URL after login based on portal, existing memberships,
 * and whether the user arrived with `intent=create-business`.
 */
export function resolvePostLoginDestination(params: {
  portal: 'partner' | 'client';
  businessCount: number;
  intent?: string | null;
  membershipCheckFailed?: boolean;
}): string {
  if (params.portal !== 'partner') {
    return '/';
  }
  if (params.intent === 'create-business') {
    return '/partner/onboarding?mode=new';
  }
  if (params.membershipCheckFailed) {
    return '/partner/dashboard';
  }
  if (params.businessCount === 0) {
    return '/partner/onboarding';
  }
  return '/partner/dashboard';
}
