'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useActiveBusiness } from '@/features/business/context';
import {
  createBranch,
  deleteBranch,
  fetchBranchById,
  fetchBranches,
  updateBranch,
  updateBranchHours,
} from './api';
import type { BranchOpeningHour, CreateBranchInput, UpdateBranchInput } from './types';

export const branchKeys = {
  all: ['branches'] as const,
  business: (businessId?: string) => [...branchKeys.all, businessId] as const,
  list: (businessId?: string) => [...branchKeys.business(businessId), 'list'] as const,
  detail: (businessId?: string, branchId?: string | null) =>
    [...branchKeys.business(businessId), 'detail', branchId] as const,
} as const;

/**
 * React Query hook to fetch all branches for active business.
 */
export function useBranches(overrideBusinessId?: string) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = overrideBusinessId || activeBusiness?.id;

  return useQuery({
    queryKey: branchKeys.list(businessId),
    queryFn: ({ signal }) => {
      if (!businessId) throw new Error('No active business selected');
      return fetchBranches(businessId, signal);
    },
    enabled: Boolean(businessId),
    staleTime: 60 * 1000,
  });
}

/**
 * React Query hook to fetch single branch details by ID.
 */
export function useBranchDetails(branchId?: string | null) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useQuery({
    queryKey: branchKeys.detail(businessId, branchId),
    queryFn: ({ signal }) => {
      if (!businessId || !branchId) throw new Error('Missing business or branch ID');
      return fetchBranchById(businessId, branchId, signal);
    },
    enabled: Boolean(businessId && branchId),
    staleTime: 60 * 1000,
  });
}

/**
 * React Query mutation to create a new branch.
 */
export function useCreateBranch() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (payload: CreateBranchInput) => {
      if (!businessId) throw new Error('No active business selected');
      return createBranch(businessId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: branchKeys.all });
    },
  });
}

/**
 * React Query mutation to update branch details.
 */
export function useUpdateBranch() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({ branchId, payload }: { branchId: string; payload: UpdateBranchInput }) => {
      if (!businessId) throw new Error('No active business selected');
      return updateBranch(businessId, branchId, payload);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: branchKeys.all });
      queryClient.invalidateQueries({
        queryKey: branchKeys.detail(businessId, variables.branchId),
      });
    },
  });
}

/**
 * React Query mutation to replace branch opening hours.
 */
export function useUpdateBranchHours() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({
      branchId,
      openingHours,
    }: {
      branchId: string;
      openingHours: BranchOpeningHour[];
    }) => {
      if (!businessId) throw new Error('No active business selected');
      return updateBranchHours(businessId, branchId, openingHours);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: branchKeys.all });
      queryClient.invalidateQueries({
        queryKey: branchKeys.detail(businessId, variables.branchId),
      });
    },
  });
}

/**
 * React Query mutation to delete a branch.
 */
export function useDeleteBranch() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (branchId: string) => {
      if (!businessId) throw new Error('No active business selected');
      return deleteBranch(businessId, branchId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: branchKeys.all });
    },
  });
}

/**
 * Convenience hook to access active branch state from business context.
 */
export function useActiveBranch() {
  const { activeBranch, branches, setActiveBranch, isBranchesLoading, refetchBranches } =
    useActiveBusiness();
  return {
    activeBranch,
    branches,
    setActiveBranch,
    isBranchesLoading,
    refetchBranches,
  };
}
