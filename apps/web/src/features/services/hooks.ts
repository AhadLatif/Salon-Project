'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appointmentKeys } from '@/features/appointments/hooks';
import { useActiveBusiness } from '@/features/business/context';
import {
  assignServiceToBranch,
  createService,
  createServiceCategory,
  deleteService,
  deleteServiceCategory,
  fetchServiceBranches,
  fetchServiceById,
  fetchServiceCategories,
  fetchServices,
  unassignServiceFromBranch,
  updateService,
  updateServiceCategory,
} from './api';
import type {
  CreateCategoryInput,
  CreateServiceInput,
  GetServicesQuery,
  UpdateCategoryInput,
  UpdateServiceInput,
} from './types';

// ---------------------------------------------------------------------------
// Query key factory (F-06): replaces string-literal keys with a typed factory
// ---------------------------------------------------------------------------

export const serviceKeys = {
  all: (businessId: string | undefined) => ['services', businessId] as const,
  list: (businessId: string | undefined, query: GetServicesQuery) =>
    [...serviceKeys.all(businessId), 'list', query] as const,
  detail: (businessId: string | undefined, serviceId: string) =>
    [...serviceKeys.all(businessId), 'detail', serviceId] as const,
  categories: (businessId: string | undefined) => ['service-categories', businessId] as const,
  categoryDetail: (businessId: string | undefined, categoryId: string) =>
    ['service-categories', businessId, categoryId] as const,
  branches: (businessId: string | undefined, serviceId: string) =>
    ['service-branches', businessId, serviceId] as const,
} as const;

export function useServiceCategories() {
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useQuery({
    queryKey: serviceKeys.categories(businessId),
    queryFn: ({ signal }) => {
      if (!businessId) throw new Error('No active business selected');
      return fetchServiceCategories(businessId, signal);
    },
    enabled: Boolean(businessId),
    staleTime: 60 * 1000,
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (payload: CreateCategoryInput) => {
      if (!businessId) throw new Error('No active business selected');
      return createServiceCategory(businessId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.categories(businessId) });
      queryClient.invalidateQueries({ queryKey: serviceKeys.all(businessId) });
    },
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({ categoryId, payload }: { categoryId: string; payload: UpdateCategoryInput }) => {
      if (!businessId) throw new Error('No active business selected');
      return updateServiceCategory(businessId, categoryId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.categories(businessId) });
      queryClient.invalidateQueries({ queryKey: serviceKeys.all(businessId) });
    },
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (categoryId: string) => {
      if (!businessId) throw new Error('No active business selected');
      return deleteServiceCategory(businessId, categoryId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.categories(businessId) });
      queryClient.invalidateQueries({ queryKey: serviceKeys.all(businessId) });
    },
  });
}

export function useServices(query: GetServicesQuery = {}) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useQuery({
    queryKey: serviceKeys.list(businessId, query),
    queryFn: ({ signal }) => {
      if (!businessId) throw new Error('No active business selected');
      return fetchServices(businessId, query, signal);
    },
    enabled: Boolean(businessId),
    staleTime: 30 * 1000,
  });
}

export function useServiceDetails(serviceId: string | null) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useQuery({
    queryKey: serviceKeys.detail(businessId, serviceId ?? ''),
    queryFn: ({ signal }) => {
      if (!businessId || !serviceId) throw new Error('Missing ID');
      return fetchServiceById(businessId, serviceId, signal);
    },
    enabled: Boolean(businessId && serviceId),
    staleTime: 60 * 1000,
  });
}

export function useCreateService() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (payload: CreateServiceInput) => {
      if (!businessId) throw new Error('No active business selected');
      return createService(businessId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.all(businessId) });
      queryClient.invalidateQueries({ queryKey: appointmentKeys.services(businessId) });
    },
  });
}

export function useUpdateService() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({ serviceId, payload }: { serviceId: string; payload: UpdateServiceInput }) => {
      if (!businessId) throw new Error('No active business selected');
      return updateService(businessId, serviceId, payload);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.all(businessId) });
      queryClient.invalidateQueries({
        queryKey: serviceKeys.detail(businessId, variables.serviceId),
      });
      queryClient.invalidateQueries({ queryKey: appointmentKeys.services(businessId) });
    },
  });
}

export function useDeleteService() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (serviceId: string) => {
      if (!businessId) throw new Error('No active business selected');
      return deleteService(businessId, serviceId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.all(businessId) });
      queryClient.invalidateQueries({ queryKey: appointmentKeys.services(businessId) });
    },
  });
}

export function useServiceBranches(serviceId: string | null) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useQuery({
    queryKey: serviceKeys.branches(businessId, serviceId ?? ''),
    queryFn: ({ signal }) => {
      if (!businessId || !serviceId) throw new Error('Missing ID');
      return fetchServiceBranches(businessId, serviceId, signal);
    },
    enabled: Boolean(businessId && serviceId),
    staleTime: 60 * 1000,
  });
}

export function useAssignServiceToBranch() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({
      serviceId,
      payload,
    }: {
      serviceId: string;
      payload: { branchId: string; customPrice?: string; customDurationMinutes?: number };
    }) => {
      if (!businessId) throw new Error('No active business selected');
      return assignServiceToBranch(businessId, serviceId, payload);
    },
    onSuccess: (_, { serviceId }) => {
      queryClient.invalidateQueries({
        queryKey: serviceKeys.branches(businessId, serviceId),
      });
      queryClient.invalidateQueries({ queryKey: serviceKeys.all(businessId) });
      queryClient.invalidateQueries({ queryKey: appointmentKeys.services(businessId) });
    },
  });
}

export function useUnassignServiceFromBranch() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({ serviceId, branchId }: { serviceId: string; branchId: string }) => {
      if (!businessId) throw new Error('No active business selected');
      return unassignServiceFromBranch(businessId, serviceId, branchId);
    },
    onSuccess: (_, { serviceId }) => {
      queryClient.invalidateQueries({
        queryKey: serviceKeys.branches(businessId, serviceId),
      });
      queryClient.invalidateQueries({ queryKey: serviceKeys.all(businessId) });
      queryClient.invalidateQueries({ queryKey: appointmentKeys.services(businessId) });
    },
  });
}
