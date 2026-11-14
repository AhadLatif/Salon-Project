'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, endOfMonth, endOfWeek, startOfMonth, startOfWeek } from 'date-fns';
import { useActiveBusiness } from '@/features/business/context';
import { useCapability } from '@/features/rbac';
import { appointmentAccess } from './access';
import {
  cancelAppointment,
  createAppointment,
  fetchAppointments,
  fetchCalendarServices,
  fetchCalendarStaff,
  rescheduleAppointment,
  updateAppointmentStatus,
} from './api';
import type {
  AppointmentStatus,
  CalendarFilters,
  CalendarViewMode,
  CreateAppointmentInput,
  UpdateAppointmentStatusInput,
} from './types';
import {
  getBranchDayBoundsUtc,
  normalizeTimeZone,
  toLocalCivilDateStr,
} from './utils/branch-timezone';

export const appointmentKeys = {
  all: ['appointments'] as const,
  business: (businessId?: string) => [...appointmentKeys.all, businessId] as const,
  list: (
    businessId?: string,
    filters?: {
      branchId?: string;
      timeZone?: string;
      dateStr?: string;
      staffMemberId?: string;
      status?: AppointmentStatus;
      viewMode?: CalendarViewMode;
    },
  ) => [...appointmentKeys.business(businessId), filters] as const,
  staff: (businessId?: string, branchId?: string) =>
    branchId
      ? (['calendar-staff', businessId, branchId] as const)
      : (['calendar-staff', businessId] as const),
  services: (businessId?: string, branchId?: string) =>
    branchId
      ? (['calendar-services', businessId, branchId] as const)
      : (['calendar-services', businessId] as const),
} as const;

export function useAppointments(filters: CalendarFilters, viewMode: CalendarViewMode = 'day') {
  const { activeBusiness, activeBranch, isBranchesLoading } = useActiveBusiness();
  const businessId = activeBusiness?.id;
  const effectiveBranchId = filters.branchId || activeBranch?.id;
  const branchTimeZone = normalizeTimeZone(activeBranch?.timezone);
  const { isOwner } = useCapability(appointmentAccess.viewAllStaffCalendars);

  // Compute civil date range according to view mode
  const base = new Date(filters.selectedDate);
  let rangeStart = base;
  let rangeEnd = base;

  if (viewMode === '3day') {
    rangeStart = base;
    rangeEnd = addDays(base, 2);
  } else if (viewMode === 'week') {
    rangeStart = startOfWeek(base, { weekStartsOn: 1 });
    rangeEnd = endOfWeek(base, { weekStartsOn: 1 });
  } else if (viewMode === 'month') {
    rangeStart = startOfWeek(startOfMonth(base), { weekStartsOn: 1 });
    rangeEnd = endOfWeek(endOfMonth(base), { weekStartsOn: 1 });
  }

  const startStr = toLocalCivilDateStr(rangeStart);
  const endStr = toLocalCivilDateStr(rangeEnd);
  const { startDate, endDate } = getBranchDayBoundsUtc(startStr, endStr, branchTimeZone);

  return useQuery({
    queryKey: appointmentKeys.list(businessId, {
      branchId: effectiveBranchId,
      timeZone: branchTimeZone,
      dateStr: `${startStr}_${endStr}`,
      staffMemberId: filters.staffMemberId,
      status: filters.status,
      viewMode,
    }),
    queryFn: ({ signal }) => {
      if (!businessId) throw new Error('No active business selected');
      if (!isOwner && !effectiveBranchId) {
        throw new Error('A branch must be selected for non-owner staff schedule.');
      }
      return fetchAppointments(
        businessId,
        {
          startDate,
          endDate,
          branchId: effectiveBranchId,
          staffMemberId: filters.staffMemberId,
          status: filters.status,
        },
        signal,
      );
    },
    enabled: Boolean(businessId && !isBranchesLoading && (effectiveBranchId || isOwner)),
    staleTime: 15 * 1000,
  });
}

export function useCalendarStaff() {
  const { activeBusiness, activeBranch } = useActiveBusiness();
  const businessId = activeBusiness?.id;
  const branchId = activeBranch?.id;

  return useQuery({
    queryKey: appointmentKeys.staff(businessId, branchId),
    queryFn: () => {
      if (!businessId) throw new Error('No active business selected');
      return fetchCalendarStaff(businessId, branchId);
    },
    enabled: Boolean(businessId),
    staleTime: 60 * 1000,
  });
}

export function useCalendarServices() {
  const { activeBusiness, activeBranch } = useActiveBusiness();
  const businessId = activeBusiness?.id;
  const branchId = activeBranch?.id;

  return useQuery({
    queryKey: appointmentKeys.services(businessId, branchId),
    queryFn: () => {
      if (!businessId) throw new Error('No active business selected');
      return fetchCalendarServices(businessId, branchId);
    },
    enabled: Boolean(businessId),
    staleTime: 60 * 1000,
  });
}

export function useCreateAppointment() {
  const { activeBusiness } = useActiveBusiness();
  const queryClient = useQueryClient();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (input: CreateAppointmentInput) => {
      if (!businessId) throw new Error('No active business selected');
      return createAppointment(businessId, input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
    },
  });
}

export function useUpdateAppointmentStatus() {
  const { activeBusiness } = useActiveBusiness();
  const queryClient = useQueryClient();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({
      appointmentId,
      status,
      branchId,
    }: {
      appointmentId: string;
      status: AppointmentStatus;
      branchId: string;
    }) => {
      if (!businessId) throw new Error('No active business selected');
      return updateAppointmentStatus(
        businessId,
        appointmentId,
        status as UpdateAppointmentStatusInput,
        branchId,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
    },
  });
}

export function useCancelAppointment() {
  const { activeBusiness } = useActiveBusiness();
  const queryClient = useQueryClient();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({
      appointmentId,
      reason,
      branchId,
    }: {
      appointmentId: string;
      reason: string;
      branchId: string;
    }) => {
      if (!businessId) throw new Error('No active business selected');
      return cancelAppointment(businessId, appointmentId, reason, branchId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
    },
  });
}

export function useRescheduleAppointment() {
  const { activeBusiness } = useActiveBusiness();
  const queryClient = useQueryClient();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({
      appointmentId,
      scheduledStartAt,
      branchId,
    }: {
      appointmentId: string;
      scheduledStartAt: string;
      branchId: string;
    }) => {
      if (!businessId) throw new Error('No active business selected');
      return rescheduleAppointment(businessId, appointmentId, scheduledStartAt, branchId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
    },
  });
}
