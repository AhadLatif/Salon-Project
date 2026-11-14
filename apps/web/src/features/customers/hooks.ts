'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useActiveBusiness } from '@/features/business/context';
import {
  addCustomerNote,
  archiveCustomer,
  assignCustomerTag,
  type CreateCustomerTagInput,
  createCustomer,
  createCustomerTag,
  deleteCustomerNote,
  deleteCustomerTag,
  fetchCustomerDetails,
  fetchCustomerNotes,
  fetchCustomers,
  fetchCustomerTags,
  unassignCustomerTag,
  updateCustomer,
} from './api';
import type {
  CreateCustomerInput,
  CustomerTag,
  GetCustomersQuery,
  UpdateCustomerInput,
} from './types';

export const customerKeys = {
  all: ['customers'] as const,
  business: (businessId?: string) => [...customerKeys.all, businessId] as const,
  list: (businessId?: string, query?: GetCustomersQuery) =>
    [...customerKeys.business(businessId), 'list', query] as const,
  detail: (businessId?: string, customerId?: string | null) =>
    ['customer', businessId, customerId] as const,
  notes: (businessId?: string, customerId?: string | null) =>
    ['customer-notes', businessId, customerId] as const,
  tags: (businessId?: string) => ['customer-tags', businessId] as const,
} as const;

export function useCustomers(query: GetCustomersQuery = {}) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useQuery({
    queryKey: customerKeys.list(businessId, query),
    queryFn: ({ signal }) => {
      if (!businessId) throw new Error('No active business selected');
      return fetchCustomers(businessId, query, signal);
    },
    enabled: Boolean(businessId),
    staleTime: 30 * 1000,
  });
}

export function useCustomerDetails(customerId: string | null) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useQuery({
    queryKey: customerKeys.detail(businessId, customerId),
    queryFn: () => {
      if (!businessId || !customerId) throw new Error('Missing ID');
      return fetchCustomerDetails(businessId, customerId);
    },
    enabled: Boolean(businessId && customerId),
    staleTime: 60 * 1000,
  });
}

export function useCustomerNotes(customerId: string | null) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useQuery({
    queryKey: customerKeys.notes(businessId, customerId),
    queryFn: () => {
      if (!businessId || !customerId) throw new Error('Missing ID');
      return fetchCustomerNotes(businessId, customerId);
    },
    enabled: Boolean(businessId && customerId),
    staleTime: 30 * 1000,
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (payload: CreateCustomerInput) => {
      if (!businessId) throw new Error('No active business selected');
      return createCustomer(businessId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerKeys.all });
    },
  });
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({ customerId, payload }: { customerId: string; payload: UpdateCustomerInput }) => {
      if (!businessId) throw new Error('No active business selected');
      return updateCustomer(businessId, customerId, payload);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: customerKeys.all });
      queryClient.invalidateQueries({
        queryKey: customerKeys.detail(businessId, variables.customerId),
      });
    },
  });
}

export function useArchiveCustomer() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (customerId: string) => {
      if (!businessId) throw new Error('No active business selected');
      return archiveCustomer(businessId, customerId);
    },
    onSuccess: (_data, customerId) => {
      queryClient.invalidateQueries({ queryKey: customerKeys.all });
      queryClient.invalidateQueries({ queryKey: customerKeys.detail(businessId, customerId) });
    },
  });
}

export function useAddCustomerNote() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({ customerId, note }: { customerId: string; note: string }) => {
      if (!businessId) throw new Error('No active business selected');
      return addCustomerNote(businessId, customerId, note);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: customerKeys.notes(businessId, variables.customerId),
      });
    },
  });
}

export function useDeleteCustomerNote() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({ customerId, noteId }: { customerId: string; noteId: string }) => {
      if (!businessId) throw new Error('No active business selected');
      return deleteCustomerNote(businessId, customerId, noteId);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: customerKeys.notes(businessId, variables.customerId),
      });
    },
  });
}

export function useCustomerTags() {
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useQuery<CustomerTag[]>({
    queryKey: customerKeys.tags(businessId),
    queryFn: ({ signal }) => {
      if (!businessId) throw new Error('No active business selected');
      return fetchCustomerTags(businessId, signal);
    },
    enabled: Boolean(businessId),
    staleTime: 60 * 1000,
  });
}

export function useCreateCustomerTag() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (payload: CreateCustomerTagInput) => {
      if (!businessId) throw new Error('No active business selected');
      return createCustomerTag(businessId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerKeys.tags(businessId) });
    },
  });
}

export function useDeleteCustomerTag() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: (tagId: string) => {
      if (!businessId) throw new Error('No active business selected');
      return deleteCustomerTag(businessId, tagId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerKeys.tags(businessId) });
      queryClient.invalidateQueries({ queryKey: customerKeys.all });
    },
  });
}

export function useAssignCustomerTag() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({ customerId, tagId }: { customerId: string; tagId: string }) => {
      if (!businessId) throw new Error('No active business selected');
      return assignCustomerTag(businessId, customerId, tagId);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: customerKeys.detail(businessId, variables.customerId),
      });
      queryClient.invalidateQueries({ queryKey: customerKeys.all });
    },
  });
}

export function useUnassignCustomerTag() {
  const queryClient = useQueryClient();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;

  return useMutation({
    mutationFn: ({ customerId, tagId }: { customerId: string; tagId: string }) => {
      if (!businessId) throw new Error('No active business selected');
      return unassignCustomerTag(businessId, customerId, tagId);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: customerKeys.detail(businessId, variables.customerId),
      });
      queryClient.invalidateQueries({ queryKey: customerKeys.all });
    },
  });
}
