import type { QueryClient } from '@tanstack/react-query';
import { setActiveBranchId, setActiveBusinessId } from '../../lib/api-client';
import { applyBusinessSelection, readWorkspacePrefs, writeWorkspacePrefs } from '../business';

export const ONBOARDING_DRAFT_STORAGE_KEY = 'salon_onboarding_draft_v1';

export interface SessionTeardownOptions {
  /**
   * Whether to clear partner-specific tenant pointers (`activeBusinessId`,
   * `activeBranchId`, and uncommitted onboarding drafts in localStorage).
   * Typically true when logging out of partner portal or switching principals.
   */
  clearPartnerTenant?: boolean;

  /**
   * If provided, explicitly sets the active business ID after teardown
   * (e.g., when accepting an invitation into a specific business).
   */
  nextBusinessId?: string | null;

  /**
   * Optional user ID to persist `nextBusinessId` into per-user workspace preferences.
   */
  userId?: string;
}

/**
 * Tears down client-side caches, in-flight network requests, and tenant context
 * across session lifecycle transitions (logout, login, register, invitation acceptance).
 *
 * Invariants:
 * 1. Halts in-flight queries so late responses cannot hydrate with stale data.
 * 2. Purges the TanStack Query cache completely to prevent cross-account cache bleed.
 * 3. Resets module-scoped tenant headers (`x-business-id`, `x-branch-id`) in `api-client`.
 * 4. Evicts unsaved partner onboarding drafts from browser storage.
 */
export async function teardownSessionCache(
  queryClient: QueryClient,
  options: SessionTeardownOptions = {},
): Promise<void> {
  const { clearPartnerTenant = false, nextBusinessId = null, userId } = options;

  // 1. Cancel in-flight queries to prevent late completions from polluting state
  try {
    await queryClient.cancelQueries();
  } catch {
    // Non-fatal: proceed to cache clearing even if query cancellation rejects
  }

  // 2. Wipe the TanStack Query cache
  queryClient.clear();

  // 3. Clear or update partner workspace tenant pointers
  if (clearPartnerTenant) {
    setActiveBusinessId(null);
    setActiveBranchId(null);
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(ONBOARDING_DRAFT_STORAGE_KEY);
      } catch {
        // Silently ignore storage errors in restricted/private browsing modes
      }
    }
  } else if (nextBusinessId !== null) {
    setActiveBusinessId(nextBusinessId);
    setActiveBranchId(null);
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(ONBOARDING_DRAFT_STORAGE_KEY);
        if (userId) {
          const prev = readWorkspacePrefs(userId);
          writeWorkspacePrefs(userId, applyBusinessSelection(prev, nextBusinessId));
        }
      } catch {
        // Silently ignore storage errors
      }
    }
  }
}
