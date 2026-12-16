'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth/session';
import { useActiveBusiness } from '@/features/business/context';
import { staffKeys } from '@/features/staff/hooks';
import { type CapabilityPolicy, type EvaluationResult, evaluateCapability } from './access-policy';
import {
  assignMemberRole,
  createCustomRole,
  deleteCustomRole,
  fetchBusinessMembers,
  fetchBusinessRoles,
  fetchMyPermissions,
  fetchPermissionsCatalog,
  fetchRoleById,
  transferOwnershipRequest,
  updateRolePermissions,
} from './api';
import type { CreateRoleInput, UpdateRolePermissionsInput } from './types';

export * from './access-policy';

export const rbacKeys = {
  all: ['rbac'] as const,
  catalog: () => [...rbacKeys.all, 'catalog'] as const,
  business: (businessId?: string) => [...rbacKeys.all, 'business', businessId] as const,
  myPermissions: (userId?: string, businessId?: string) =>
    [...rbacKeys.all, 'user', userId, 'business', businessId, 'my-permissions'] as const,
  roles: (businessId?: string) => [...rbacKeys.business(businessId), 'roles'] as const,
  role: (businessId?: string, roleId?: string | null) =>
    [...rbacKeys.business(businessId), 'role', roleId] as const,
  members: (businessId?: string) => [...rbacKeys.business(businessId), 'members'] as const,
} as const;

/**
 * React Query hook to fetch the complete system permissions catalog.
 */
export function usePermissionsCatalog() {
  return useQuery({
    queryKey: rbacKeys.catalog(),
    queryFn: ({ signal }) => fetchPermissionsCatalog(signal),
    staleTime: 10 * 60 * 1000, // 10 minutes cache
  });
}

/**
 * React Query hook to fetch the authenticated user's permissions in the active business.
 */
export function useMyPermissions() {
  const { user } = useSession();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;
  const userId = user?.id;

  return useQuery({
    queryKey: rbacKeys.myPermissions(userId, businessId),
    queryFn: ({ signal }) => {
      if (!businessId) throw new Error('No active business selected');
      return fetchMyPermissions(businessId, signal);
    },
    enabled: Boolean(businessId && userId),
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * React Query capability evaluator hook.
 *
 * Evaluates whether the authenticated user possesses the required capability policy
 * in the active business workspace.
 */
export function useCapability(policy?: CapabilityPolicy | null) {
  const { data, isLoading, isError, isFetching, refetch } = useMyPermissions();
  const evaluation: EvaluationResult = evaluateCapability(
    policy,
    data ?? (isLoading ? undefined : null),
    {
      isLoading,
      isError,
    },
  );
  return { ...evaluation, isFetching, refetch };
}

/**
 * React Query hook to fetch all roles for the active business tenant.
 */
export function useBusinessRoles(overrideBusinessId?: string, options?: { enabled?: boolean }) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = overrideBusinessId || activeBusiness?.id;

  return useQuery({
    queryKey: rbacKeys.roles(businessId),
    queryFn: ({ signal }) => {
      if (!businessId) throw new Error('No active business selected');
      return fetchBusinessRoles(businessId, signal);
    },
    enabled: Boolean(businessId) && (options?.enabled ?? true),
    staleTime: 60 * 1000,
  });
}

/**
 * React Query hook to fetch a single role's detail by ID.
 */
export function useRoleDetails(roleId?: string | null) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useQuery({
    queryKey: rbacKeys.role(businessId, roleId),
    queryFn: ({ signal }) => {
      if (!businessId || !roleId) throw new Error('Missing business or role ID');
      return fetchRoleById(businessId, roleId, signal);
    },
    enabled: Boolean(businessId && roleId),
    staleTime: 60 * 1000,
  });
}

/**
 * Mutation to create a new custom role for the active business.
 */
export function useCreateCustomRole() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: async (payload: CreateRoleInput) => {
      if (!businessId) throw new Error('No active business selected');
      return createCustomRole(businessId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rbacKeys.roles(businessId) });
    },
  });
}

/**
 * Mutation to update permission assignments for an existing custom role.
 */
export function useUpdateRolePermissions() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: async ({
      roleId,
      payload,
    }: {
      roleId: string;
      payload: UpdateRolePermissionsInput;
    }) => {
      if (!businessId) throw new Error('No active business selected');
      return updateRolePermissions(businessId, roleId, payload);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: rbacKeys.roles(businessId) });
      queryClient.invalidateQueries({
        queryKey: rbacKeys.role(businessId, variables.roleId),
      });
    },
  });
}

/**
 * Mutation to delete an existing custom role for the active business.
 */
export function useDeleteCustomRole() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: async (roleId: string) => {
      if (!businessId) throw new Error('No active business selected');
      return deleteCustomRole(businessId, roleId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rbacKeys.roles(businessId) });
    },
  });
}

/**
 * React Query hook to fetch all business members with their assigned permission roles.
 */
export function useBusinessMembers(overrideBusinessId?: string, options?: { enabled?: boolean }) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = overrideBusinessId || activeBusiness?.id;

  return useQuery({
    queryKey: rbacKeys.members(businessId),
    queryFn: ({ signal }) => {
      if (!businessId) throw new Error('No active business selected');
      return fetchBusinessMembers(businessId, signal);
    },
    enabled: Boolean(businessId) && (options?.enabled ?? true),
    staleTime: 60 * 1000,
  });
}

/**
 * Mutation to assign or reassign a permission role to a business member.
 */
export function useAssignMemberRole() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: async ({ memberId, roleId }: { memberId: string; roleId: string }) => {
      if (!businessId) throw new Error('No active business selected');
      return assignMemberRole(businessId, memberId, roleId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rbacKeys.members(businessId) });
      queryClient.invalidateQueries({ queryKey: staffKeys.all });
    },
  });
}

/**
 * Mutation to transfer workspace ownership to another active team member.
 */
export function useTransferOwnership() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: async ({ newOwnerMemberId }: { newOwnerMemberId: string }) => {
      if (!businessId) throw new Error('No active business selected');
      return transferOwnershipRequest(businessId, newOwnerMemberId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rbacKeys.members(businessId) });
      queryClient.invalidateQueries({ queryKey: [...rbacKeys.all, 'user'] });
      queryClient.invalidateQueries({ queryKey: staffKeys.all });
    },
  });
}
