import { ApiError, partnerApi, setActiveBusinessId, unwrap } from '@/lib/api-client';

export class BusinessApiError extends ApiError {
  constructor(status: number, message: string, details?: Record<string, string>) {
    super(status, message, details);
    this.name = 'BusinessApiError';
  }
}

export interface BusinessSummary {
  id: string;
  name: string;
  slug: string;
  status: string;
  phoneNumber: string | null;
  email: string | null;
  description: string | null;
  socialLinks: Record<string, string> | null;
  logoUrl?: string | null;
}

export interface CreateBusinessInput {
  name: string;
  slug: string;
  email: string;
  phoneNumber: string;
  description?: string | null;
  socialLinks?: Record<string, string> | null;
}

export interface UpdateBusinessInput {
  name?: string;
  description?: string | null;
  email?: string;
  phoneNumber?: string;
  socialLinks?: Record<string, string> | null;
}

export async function fetchMyBusinesses(): Promise<BusinessSummary[]> {
  const res = await partnerApi.GET('/api/v1/businesses/me');
  const data = unwrap<{ businesses: BusinessSummary[] }>(res, BusinessApiError);
  return data.businesses ?? [];
}

export async function fetchBusinessById(
  businessId: string,
  signal?: AbortSignal,
): Promise<BusinessSummary> {
  const res = await partnerApi.GET('/api/v1/businesses/{businessId}', {
    params: { path: { businessId } },
    signal,
  });
  const data = unwrap<{ business: BusinessSummary }>(res, BusinessApiError);
  return data.business;
}

export async function createBusiness(input: CreateBusinessInput): Promise<BusinessSummary> {
  const res = await partnerApi.POST('/api/v1/businesses', {
    body: input,
  });
  const data = unwrap<{ business: BusinessSummary }>(res, BusinessApiError);
  return data.business;
}

export async function updateBusiness(
  businessId: string,
  input: UpdateBusinessInput,
): Promise<BusinessSummary> {
  const res = await partnerApi.PATCH('/api/v1/businesses/{businessId}', {
    params: { path: { businessId } },
    body: input,
  });
  const data = unwrap<{ business: BusinessSummary }>(res, BusinessApiError);
  return data.business;
}

export const businessKeys = {
  all: ['businesses'] as const,
  mine: (userId?: string) => ['user', userId, ...businessKeys.all, 'me'] as const,
  detail: (userId?: string, businessId?: string) =>
    ['user', userId, ...businessKeys.all, 'detail', businessId] as const,
} as const;

export { setActiveBusinessId };
