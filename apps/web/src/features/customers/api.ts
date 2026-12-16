import { ApiError, partnerApi, unwrap } from '@/lib/api-client';
import type {
  CreateCustomerInput,
  Customer,
  CustomerNote,
  CustomerTag,
  GetCustomersQuery,
  UpdateCustomerInput,
} from './types';

export interface CreateCustomerTagInput {
  name: string;
  color?: string | null;
  description?: string | null;
}

export interface CustomersListResponse {
  customers: Customer[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export class CustomerApiError extends ApiError {
  constructor(status: number, message: string, details?: Record<string, string>) {
    super(status, message, details);
    this.name = 'CustomerApiError';
  }
}

export async function fetchCustomers(
  businessId: string,
  query: GetCustomersQuery = {},
  signal?: AbortSignal,
): Promise<CustomersListResponse> {
  const res = await partnerApi.GET('/api/v1/businesses/{businessId}/customers', {
    params: {
      path: { businessId },
      query: {
        page: query.page,
        limit: query.limit,
        search: query.search,
        status: query.status && query.status !== 'all' ? query.status : undefined,
        tagId: query.tagId,
        marketingOptIn:
          query.marketingOptIn === undefined ? undefined : query.marketingOptIn ? 'true' : 'false',
        sortBy: query.sortBy,
      },
    },
    signal,
  });
  const data = unwrap<{ customers: Customer[]; total?: number }>(res, CustomerApiError);
  const envelope = res.data as { meta?: { total?: number; page?: number; limit?: number } };

  const total = data.total ?? envelope?.meta?.total ?? data.customers?.length ?? 0;
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;

  return {
    customers: data.customers ?? [],
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function fetchCustomerDetails(
  businessId: string,
  customerId: string,
): Promise<Customer> {
  const res = await partnerApi.GET('/api/v1/businesses/{businessId}/customers/{customerId}', {
    params: { path: { businessId, customerId } },
  });
  const data = unwrap<{ customer: Customer }>(res, CustomerApiError);
  return data.customer;
}

export async function createCustomer(
  businessId: string,
  payload: CreateCustomerInput,
): Promise<Customer> {
  const res = await partnerApi.POST('/api/v1/businesses/{businessId}/customers', {
    params: { path: { businessId } },
    body: payload,
  });
  const data = unwrap<{ customer: Customer }>(res, CustomerApiError);
  return data.customer;
}

export async function updateCustomer(
  businessId: string,
  customerId: string,
  payload: UpdateCustomerInput,
): Promise<Customer> {
  const res = await partnerApi.PATCH('/api/v1/businesses/{businessId}/customers/{customerId}', {
    params: { path: { businessId, customerId } },
    body: payload,
  });
  const data = unwrap<{ customer: Customer }>(res, CustomerApiError);
  return data.customer;
}

export async function archiveCustomer(businessId: string, customerId: string): Promise<void> {
  const res = await partnerApi.DELETE('/api/v1/businesses/{businessId}/customers/{customerId}', {
    params: { path: { businessId, customerId } },
  });
  unwrap<null>(res, CustomerApiError);
}

export async function fetchCustomerNotes(
  businessId: string,
  customerId: string,
): Promise<CustomerNote[]> {
  const res = await partnerApi.GET('/api/v1/businesses/{businessId}/customers/{customerId}/notes', {
    params: { path: { businessId, customerId } },
  });
  const data = unwrap<{ notes: CustomerNote[] }>(res, CustomerApiError);
  return data.notes ?? [];
}

export async function addCustomerNote(
  businessId: string,
  customerId: string,
  note: string,
): Promise<CustomerNote> {
  const res = await partnerApi.POST(
    '/api/v1/businesses/{businessId}/customers/{customerId}/notes',
    {
      params: { path: { businessId, customerId } },
      body: { note },
    },
  );
  const data = unwrap<{ note: CustomerNote }>(res, CustomerApiError);
  return data.note;
}

export async function deleteCustomerNote(
  businessId: string,
  customerId: string,
  noteId: string,
): Promise<void> {
  const res = await partnerApi.DELETE(
    '/api/v1/businesses/{businessId}/customers/{customerId}/notes/{noteId}',
    {
      params: { path: { businessId, customerId, noteId } },
    },
  );
  unwrap<null>(res, CustomerApiError);
}

export async function fetchCustomerTags(
  businessId: string,
  signal?: AbortSignal,
): Promise<CustomerTag[]> {
  const res = await partnerApi.GET('/api/v1/businesses/{businessId}/customer-tags', {
    params: { path: { businessId } },
    signal,
  });
  const data = unwrap<{ tags: CustomerTag[] }>(res, CustomerApiError);
  return data.tags ?? [];
}

export async function createCustomerTag(
  businessId: string,
  payload: CreateCustomerTagInput,
): Promise<CustomerTag> {
  const res = await partnerApi.POST('/api/v1/businesses/{businessId}/customer-tags', {
    params: { path: { businessId } },
    body: payload,
  });
  const data = unwrap<{ tag: CustomerTag }>(res, CustomerApiError);
  return data.tag;
}

export async function deleteCustomerTag(businessId: string, tagId: string): Promise<void> {
  const res = await partnerApi.DELETE('/api/v1/businesses/{businessId}/customer-tags/{tagId}', {
    params: { path: { businessId, tagId } },
  });
  unwrap<{ deleted: boolean }>(res, CustomerApiError);
}

export async function assignCustomerTag(
  businessId: string,
  customerId: string,
  tagId: string,
): Promise<void> {
  const res = await partnerApi.POST('/api/v1/businesses/{businessId}/customers/{customerId}/tags', {
    params: { path: { businessId, customerId } },
    body: { tagId },
  });
  unwrap<unknown>(res, CustomerApiError);
}

export async function unassignCustomerTag(
  businessId: string,
  customerId: string,
  tagId: string,
): Promise<void> {
  const res = await partnerApi.DELETE(
    '/api/v1/businesses/{businessId}/customers/{customerId}/tags/{tagId}',
    {
      params: { path: { businessId, customerId, tagId } },
    },
  );
  unwrap<unknown>(res, CustomerApiError);
}
