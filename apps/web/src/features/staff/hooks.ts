import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useActiveBusiness } from '@/features/business/context';
import {
  type AddShiftInput,
  type AssignBranchInput,
  type AssignServiceInput,
  addShiftToSchedule,
  assignServiceToStaff,
  assignStaffToBranch,
  type CreateStaffMemberInput,
  type CreateStaffWorkScheduleInput,
  cancelStaffInvitation,
  createStaffMember,
  createStaffWorkSchedule,
  deactivateStaffMember,
  fetchStaffMemberDetails,
  fetchStaffMembers,
  fetchStaffWorkSchedules,
  reactivateStaffMember,
  resendStaffInvitation,
  type StaffMember,
  type StaffMemberDetail,
  type StaffWorkSchedule,
  type UpdateStaffMemberInput,
  unassignServiceFromStaff,
  unassignStaffFromBranch,
  updateStaffMember,
} from './api';

export const staffKeys = {
  all: ['staff'] as const,
  lists: () => [...staffKeys.all, 'list'] as const,
  list: (businessId: string | null, status?: string) =>
    [...staffKeys.lists(), businessId, status ?? 'all'] as const,
  details: () => [...staffKeys.all, 'detail'] as const,
  detail: (businessId: string | null, staffMemberId: string | null) =>
    [...staffKeys.details(), businessId, staffMemberId] as const,
  schedules: (businessId: string | null, staffMemberId: string | null, branchId: string | null) =>
    [...staffKeys.all, 'schedules', businessId, staffMemberId, branchId] as const,
} as const;

export function useStaffMembers(query?: {
  status?: 'active' | 'inactive' | 'all';
  enabled?: boolean;
}) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id ?? null;
  const status = query?.status ?? 'all';
  const isEnabled = query?.enabled ?? true;

  return useQuery<StaffMember[]>({
    queryKey: staffKeys.list(businessId, status),
    queryFn: ({ signal }) => fetchStaffMembers(businessId ?? '', { status }, signal),
    enabled: Boolean(businessId) && isEnabled,
    staleTime: 60 * 1000,
  });
}

export function useStaffMemberDetails(staffMemberId: string | null) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id ?? null;

  return useQuery<StaffMemberDetail>({
    queryKey: staffKeys.detail(businessId, staffMemberId),
    queryFn: ({ signal }) => fetchStaffMemberDetails(businessId ?? '', staffMemberId ?? '', signal),
    enabled: Boolean(businessId && staffMemberId),
    staleTime: 30 * 1000,
  });
}

export function useCreateStaffMember() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (payload: CreateStaffMemberInput) => {
      if (!businessId) throw new Error('No active business selected');
      return createStaffMember(businessId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
    },
  });
}

export function useUpdateStaffMember() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({
      staffMemberId,
      payload,
    }: {
      staffMemberId: string;
      payload: UpdateStaffMemberInput;
    }) => {
      if (!businessId) throw new Error('No active business selected');
      return updateStaffMember(businessId, staffMemberId, payload);
    },
    onSuccess: (_, { staffMemberId }) => {
      queryClient.invalidateQueries({
        queryKey: staffKeys.detail(businessId ?? null, staffMemberId),
      });
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
    },
  });
}

export function useDeactivateStaffMember() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (staffMemberId: string) => {
      if (!businessId) throw new Error('No active business selected');
      return deactivateStaffMember(businessId, staffMemberId);
    },
    onSuccess: (_, staffMemberId) => {
      queryClient.invalidateQueries({
        queryKey: staffKeys.detail(businessId ?? null, staffMemberId),
      });
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
    },
  });
}

export function useReactivateStaffMember() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (staffMemberId: string) => {
      if (!businessId) throw new Error('No active business selected');
      return reactivateStaffMember(businessId, staffMemberId);
    },
    onSuccess: (_, staffMemberId) => {
      queryClient.invalidateQueries({
        queryKey: staffKeys.detail(businessId ?? null, staffMemberId),
      });
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
    },
  });
}

export function useResendStaffInvitation() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (arg: string | { staffMemberId: string }) => {
      const staffMemberId = typeof arg === 'string' ? arg : arg.staffMemberId;
      if (!businessId) throw new Error('No active business selected');
      return resendStaffInvitation(businessId, staffMemberId);
    },
    onSuccess: (_, arg) => {
      const staffMemberId = typeof arg === 'string' ? arg : arg.staffMemberId;
      queryClient.invalidateQueries({
        queryKey: staffKeys.detail(businessId ?? null, staffMemberId),
      });
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
    },
  });
}

export function useCancelStaffInvitation() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (arg: string | { staffMemberId: string }) => {
      const staffMemberId = typeof arg === 'string' ? arg : arg.staffMemberId;
      if (!businessId) throw new Error('No active business selected');
      return cancelStaffInvitation(businessId, staffMemberId);
    },
    onSuccess: (_, arg) => {
      const staffMemberId = typeof arg === 'string' ? arg : arg.staffMemberId;
      queryClient.invalidateQueries({
        queryKey: staffKeys.detail(businessId ?? null, staffMemberId),
      });
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
    },
  });
}

export function useAssignServiceToStaff() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({
      staffMemberId,
      payload,
    }: {
      staffMemberId: string;
      payload: AssignServiceInput;
    }) => {
      if (!businessId) throw new Error('No active business selected');
      return assignServiceToStaff(businessId, staffMemberId, payload);
    },
    onSuccess: (_, { staffMemberId }) => {
      queryClient.invalidateQueries({
        queryKey: staffKeys.detail(businessId ?? null, staffMemberId),
      });
    },
  });
}

export function useUnassignServiceFromStaff() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({ staffMemberId, serviceId }: { staffMemberId: string; serviceId: string }) => {
      if (!businessId) throw new Error('No active business selected');
      return unassignServiceFromStaff(businessId, staffMemberId, serviceId);
    },
    onSuccess: (_, { staffMemberId }) => {
      queryClient.invalidateQueries({
        queryKey: staffKeys.detail(businessId ?? null, staffMemberId),
      });
    },
  });
}

export function useAssignStaffToBranch() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({
      staffMemberId,
      payload,
    }: {
      staffMemberId: string;
      payload: AssignBranchInput;
    }) => {
      if (!businessId) throw new Error('No active business selected');
      return assignStaffToBranch(businessId, staffMemberId, payload);
    },
    onSuccess: (_, { staffMemberId }) => {
      queryClient.invalidateQueries({
        queryKey: staffKeys.detail(businessId ?? null, staffMemberId),
      });
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
    },
  });
}

export function useUnassignStaffFromBranch() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({ staffMemberId, branchId }: { staffMemberId: string; branchId: string }) => {
      if (!businessId) throw new Error('No active business selected');
      return unassignStaffFromBranch(businessId, staffMemberId, branchId);
    },
    onSuccess: (_, { staffMemberId }) => {
      queryClient.invalidateQueries({
        queryKey: staffKeys.detail(businessId ?? null, staffMemberId),
      });
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
    },
  });
}

export function useStaffWorkSchedules(staffMemberId: string | null, branchId: string | null) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id ?? null;

  return useQuery<StaffWorkSchedule[]>({
    queryKey: staffKeys.schedules(businessId, staffMemberId, branchId),
    queryFn: ({ signal }) =>
      fetchStaffWorkSchedules(businessId ?? '', staffMemberId ?? '', branchId ?? '', signal),
    enabled: Boolean(businessId && staffMemberId && branchId),
    staleTime: 60 * 1000,
  });
}

export function useCreateStaffWorkSchedule() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({
      staffMemberId,
      payload,
    }: {
      staffMemberId: string;
      payload: CreateStaffWorkScheduleInput;
    }) => {
      if (!businessId) throw new Error('No active business selected');
      return createStaffWorkSchedule(businessId, staffMemberId, payload);
    },
    onSuccess: (_, { staffMemberId, payload }) => {
      queryClient.invalidateQueries({
        queryKey: staffKeys.schedules(businessId ?? null, staffMemberId, payload.branchId),
      });
      queryClient.invalidateQueries({
        queryKey: staffKeys.detail(businessId ?? null, staffMemberId),
      });
    },
  });
}

export function useAddShiftToSchedule() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({
      staffMemberId,
      branchId,
      workScheduleId,
      payload,
    }: {
      staffMemberId: string;
      branchId: string;
      workScheduleId: string;
      payload: AddShiftInput;
    }) => {
      if (!businessId) throw new Error('No active business selected');
      return addShiftToSchedule(businessId, staffMemberId, branchId, workScheduleId, payload);
    },
    onSuccess: (_, { staffMemberId, branchId }) => {
      queryClient.invalidateQueries({
        queryKey: staffKeys.schedules(businessId ?? null, staffMemberId, branchId),
      });
      queryClient.invalidateQueries({
        queryKey: staffKeys.detail(businessId ?? null, staffMemberId),
      });
    },
  });
}
