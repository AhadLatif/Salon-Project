import { ApiError, partnerApi, unwrap } from '@/lib/api-client';
import type {
  CreateCategoryInput,
  CreateServiceInput,
  GetServicesQuery,
  Service,
  ServiceBranchAssignment,
  ServiceCategory,
  UpdateCategoryInput,
  UpdateServiceInput,
} from './types';

export class ServiceApiError extends ApiError {
  constructor(status: number, message: string, details?: Record<string, string>) {
    super(status, message, details);
    this.name = 'ServiceApiError';
  }
}

// ---------------------------------------------------------------------------
// Category Operations
// ---------------------------------------------------------------------------

export async function fetchServiceCategories(
  businessId: string,
  signal?: AbortSignal,
): Promise<ServiceCategory[]> {
  const res = await partnerApi.GET('/api/v1/businesses/{id}/service-categories', {
    params: { path: { id: businessId } },
    signal,
  });
  const data = unwrap<{ categories: ServiceCategory[] }>(res, ServiceApiError);
  return data.categories ?? [];
}

export async function createServiceCategory(
  businessId: string,
  payload: CreateCategoryInput,
): Promise<ServiceCategory> {
  const res = await partnerApi.POST('/api/v1/businesses/{id}/service-categories', {
    params: { path: { id: businessId } },
    body: payload,
  });
  const data = unwrap<{ category: ServiceCategory }>(res, ServiceApiError);
  return data.category;
}

export async function updateServiceCategory(
  businessId: string,
  categoryId: string,
  payload: UpdateCategoryInput,
): Promise<ServiceCategory> {
  const res = await partnerApi.PATCH('/api/v1/businesses/{id}/service-categories/{categoryId}', {
    params: { path: { id: businessId, categoryId } },
    body: payload,
  });
  const data = unwrap<{ category: ServiceCategory }>(res, ServiceApiError);
  return data.category;
}

export async function deleteServiceCategory(businessId: string, categoryId: string): Promise<void> {
  const res = await partnerApi.DELETE('/api/v1/businesses/{id}/service-categories/{categoryId}', {
    params: { path: { id: businessId, categoryId } },
  });
  unwrap<unknown>(res, ServiceApiError);
}

// ---------------------------------------------------------------------------
// Service Operations
// ---------------------------------------------------------------------------

export async function fetchServices(
  businessId: string,
  query: GetServicesQuery = {},
  signal?: AbortSignal,
): Promise<Service[]> {
  const res = await partnerApi.GET('/api/v1/businesses/{id}/services', {
    params: {
      path: { id: businessId },
      query: {
        categoryId: query.categoryId,
        includeInactive: query.includeInactive ? 'true' : 'false',
      },
    },
    signal,
  });
  const data = unwrap<{ services: Service[] }>(res, ServiceApiError);
  let list = data.services ?? [];

  if (query.search?.trim()) {
    const q = query.search.trim().toLowerCase();
    list = list.filter(
      (s) => s.name.toLowerCase().includes(q) || s.description?.toLowerCase().includes(q),
    );
  }

  return list;
}

export async function fetchServiceById(
  businessId: string,
  serviceId: string,
  signal?: AbortSignal,
): Promise<Service> {
  const res = await partnerApi.GET('/api/v1/businesses/{id}/services/{serviceId}', {
    params: { path: { id: businessId, serviceId } },
    signal,
  });
  const data = unwrap<{ service: Service }>(res, ServiceApiError);
  return data.service;
}

export async function createService(
  businessId: string,
  payload: CreateServiceInput,
): Promise<Service> {
  const res = await partnerApi.POST('/api/v1/businesses/{id}/services', {
    params: { path: { id: businessId } },
    body: payload,
  });
  const data = unwrap<{ service: Service }>(res, ServiceApiError);
  return data.service;
}

export async function updateService(
  businessId: string,
  serviceId: string,
  payload: UpdateServiceInput,
): Promise<Service> {
  const res = await partnerApi.PATCH('/api/v1/businesses/{id}/services/{serviceId}', {
    params: { path: { id: businessId, serviceId } },
    body: payload,
  });
  const data = unwrap<{ service: Service }>(res, ServiceApiError);
  return data.service;
}

export async function deleteService(businessId: string, serviceId: string): Promise<void> {
  const res = await partnerApi.DELETE('/api/v1/businesses/{id}/services/{serviceId}', {
    params: { path: { id: businessId, serviceId } },
  });
  unwrap<unknown>(res, ServiceApiError);
}

// ---------------------------------------------------------------------------
// Branch Assignments
// ---------------------------------------------------------------------------

export async function fetchServiceBranches(
  businessId: string,
  serviceId: string,
  signal?: AbortSignal,
): Promise<ServiceBranchAssignment[]> {
  const res = await partnerApi.GET('/api/v1/businesses/{id}/services/{serviceId}/branches', {
    params: { path: { id: businessId, serviceId } },
    signal,
  });
  const data = unwrap<{ assignments: ServiceBranchAssignment[] }>(res, ServiceApiError);
  return data.assignments ?? [];
}

export async function assignServiceToBranch(
  businessId: string,
  serviceId: string,
  payload: { branchId: string; customPrice?: string; customDurationMinutes?: number },
): Promise<void> {
  const res = await partnerApi.POST('/api/v1/businesses/{id}/services/{serviceId}/branches', {
    params: { path: { id: businessId, serviceId } },
    body: payload,
  });
  unwrap<unknown>(res, ServiceApiError);
}

export async function unassignServiceFromBranch(
  businessId: string,
  serviceId: string,
  branchId: string,
): Promise<void> {
  const res = await partnerApi.DELETE(
    '/api/v1/businesses/{id}/services/{serviceId}/branches/{branchId}',
    {
      params: { path: { id: businessId, serviceId, branchId } },
    },
  );
  unwrap<unknown>(res, ServiceApiError);
}
