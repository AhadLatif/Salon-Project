'use client';

import { useQuery } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useSession } from '@/features/auth/session';
import { branchKeys, fetchBranches } from '@/features/branches';
import type { Branch } from '@/features/branches/types';
import { getActiveBusinessId, setActiveBranchId } from '@/lib/api-client';
import { type BusinessSummary, businessKeys, fetchMyBusinesses, setActiveBusinessId } from './api';
import {
  applyBranchSelection,
  applyBusinessSelection,
  EMPTY_WORKSPACE_PREFS,
  readWorkspacePrefs,
  resolveActiveBranch,
  resolveActiveBusiness,
  type WorkspacePrefs,
  writeWorkspacePrefs,
} from './workspace-state';

export interface BusinessContextValue {
  activeBusiness: BusinessSummary | null;
  businesses: BusinessSummary[];
  activeBranch: Branch | null;
  branches: Branch[];
  isLoading: boolean;
  isBranchesLoading: boolean;
  isBranchesError: boolean;
  isBranchesFetching: boolean;
  isError: boolean;
  error: Error | null;
  setActiveBusiness: (business: BusinessSummary) => void;
  setActiveBranch: (branch: Branch) => void;
  refetchBusinesses: () => Promise<unknown>;
  refetchBranches: () => Promise<unknown>;
}

const BusinessContext = createContext<BusinessContextValue | null>(null);

export function BusinessProvider({ children }: { children: ReactNode }) {
  const { status, user } = useSession();
  const [prefs, setPrefs] = useState<WorkspacePrefs>(EMPTY_WORKSPACE_PREFS);
  const [hydratedUserId, setHydratedUserId] = useState<string | null>(null);

  // Hydrate per-user workspace selection from localStorage after mount (F-01 / no-web-storage-in-state-init)
  useEffect(() => {
    if (!user?.id) {
      setPrefs(EMPTY_WORKSPACE_PREFS);
      setHydratedUserId(null);
      setActiveBusinessId(null);
      setActiveBranchId(null);
      return;
    }

    // If an explicit businessId was seeded in memory prior to mount (e.g. invitation acceptance),
    // honor it ahead of any older stored businessId.
    const seededBusinessId = getActiveBusinessId();
    const hydrated = readWorkspacePrefs(user.id, seededBusinessId);
    setPrefs(hydrated);
    setHydratedUserId(user.id);
  }, [user?.id]);

  // Persist preference changes for the currently hydrated user
  useEffect(() => {
    if (!user?.id || hydratedUserId !== user.id) return;
    writeWorkspacePrefs(user.id, prefs);
  }, [user?.id, hydratedUserId, prefs]);

  const {
    data: businesses = [],
    isLoading,
    isError,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: businessKeys.mine(user?.id),
    queryFn: fetchMyBusinesses,
    enabled: status === 'authenticated' && Boolean(user?.id),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const error = useMemo<Error | null>(() => {
    if (!isError) return null;
    return queryError instanceof Error
      ? queryError
      : new Error('Unable to load your workspace memberships.');
  }, [isError, queryError]);

  // Pure synchronous derivation: activeBusiness is resolved on the exact render `businesses` arrives
  const activeBusiness = useMemo<BusinessSummary | null>(
    () => resolveActiveBusiness(businesses, prefs.businessId),
    [businesses, prefs.businessId],
  );

  // Synchronously align API client's activeBusinessId before any child queryFn executes
  setActiveBusinessId(activeBusiness?.id ?? null);

  const {
    data: branches = [],
    isLoading: isBranchesLoading,
    isError: isBranchesError,
    isFetching: isBranchesFetching,
    refetch: refetchBranches,
  } = useQuery({
    queryKey: branchKeys.list(activeBusiness?.id),
    queryFn: ({ signal }) => {
      if (!activeBusiness?.id) throw new Error('No active business selected');
      return fetchBranches(activeBusiness.id, signal);
    },
    enabled: status === 'authenticated' && Boolean(user?.id && activeBusiness?.id),
    staleTime: 60 * 1000,
  });

  // Pure synchronous derivation: activeBranch is scoped strictly to `activeBusiness`'s `branches`
  // so switching businesses can never leave the previous salon's branch active for even 1 render.
  const activeBranch = useMemo<Branch | null>(
    () => resolveActiveBranch(activeBusiness, branches, prefs.branchByBusiness),
    [activeBusiness, branches, prefs.branchByBusiness],
  );

  // Synchronously align API client's activeBranchId before any child queryFn executes
  setActiveBranchId(activeBranch?.id ?? null);

  const setActiveBusiness = useCallback((business: BusinessSummary) => {
    setActiveBusinessId(business.id);
    setActiveBranchId(null);
    setPrefs((prev) => applyBusinessSelection(prev, business.id));
  }, []);

  const setActiveBranch = useCallback(
    (branch: Branch) => {
      setActiveBranchId(branch.id);
      const targetBusinessId = branch.businessId || activeBusiness?.id;
      if (!targetBusinessId) return;
      setPrefs((prev) => applyBranchSelection(prev, targetBusinessId, branch.id));
    },
    [activeBusiness?.id],
  );

  // F-31: Stable provider value — memoized to prevent unnecessary consumer re-renders
  const value = useMemo(
    () => ({
      activeBusiness,
      businesses,
      activeBranch,
      branches,
      isLoading,
      isBranchesLoading,
      isBranchesError,
      isBranchesFetching,
      isError,
      error,
      setActiveBusiness,
      setActiveBranch,
      refetchBusinesses: refetch,
      refetchBranches,
    }),
    [
      activeBusiness,
      businesses,
      activeBranch,
      branches,
      isLoading,
      isBranchesLoading,
      isBranchesError,
      isBranchesFetching,
      isError,
      error,
      setActiveBusiness,
      setActiveBranch,
      refetch,
      refetchBranches,
    ],
  );

  return <BusinessContext.Provider value={value}>{children}</BusinessContext.Provider>;
}

export function useActiveBusiness(): BusinessContextValue {
  const context = useContext(BusinessContext);
  if (!context) {
    throw new Error('useActiveBusiness must be used within a BusinessProvider');
  }
  return context;
}
