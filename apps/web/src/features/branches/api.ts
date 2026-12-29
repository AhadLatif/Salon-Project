import { ApiError, partnerApi, unwrap } from '@/lib/api-client';
import { withLookupDeadline } from '@/lib/metered-lookup';
import type { Branch, BranchOpeningHour, CreateBranchInput, UpdateBranchInput } from './types';

export class BranchApiError extends ApiError {
  constructor(status: number, message: string, details?: Record<string, string>) {
    super(status, message, details);
    this.name = 'BranchApiError';
  }
}

/**
 * Fetches all branches for the specified business tenant.
 */
export async function fetchBranches(businessId: string, signal?: AbortSignal): Promise<Branch[]> {
  const res = await partnerApi.GET('/api/v1/businesses/{id}/branches', {
    params: { path: { id: businessId } },
    signal,
  });
  const data = unwrap<{ branches: Branch[] }>(res, BranchApiError);
  return data.branches ?? [];
}

/**
 * Fetches single branch details by ID.
 */
export async function fetchBranchById(
  businessId: string,
  branchId: string,
  signal?: AbortSignal,
): Promise<Branch> {
  const res = await partnerApi.GET('/api/v1/businesses/{id}/branches/{branchId}', {
    params: { path: { id: businessId, branchId } },
    signal,
  });
  const data = unwrap<{ branch: Branch }>(res, BranchApiError);
  return data.branch;
}

/**
 * Creates a new branch for the business tenant.
 */
export async function createBranch(
  businessId: string,
  payload: CreateBranchInput,
): Promise<Branch> {
  const res = await partnerApi.POST('/api/v1/businesses/{id}/branches', {
    params: { path: { id: businessId } },
    body: payload,
  });
  const data = unwrap<{ branch: Branch }>(res, BranchApiError);
  return data.branch;
}

/**
 * Updates an existing branch's details.
 */
export async function updateBranch(
  businessId: string,
  branchId: string,
  payload: UpdateBranchInput,
): Promise<Branch> {
  const res = await partnerApi.PATCH('/api/v1/businesses/{id}/branches/{branchId}', {
    params: { path: { id: businessId, branchId } },
    body: payload,
  });
  const data = unwrap<{ branch: Branch }>(res, BranchApiError);
  return data.branch;
}

/**
 * Updates opening hours matrix for a branch.
 */
export async function updateBranchHours(
  businessId: string,
  branchId: string,
  openingHours: BranchOpeningHour[],
): Promise<Branch> {
  const res = await partnerApi.PUT('/api/v1/businesses/{id}/branches/{branchId}/hours', {
    params: { path: { id: businessId, branchId } },
    body: { openingHours },
  });
  const data = unwrap<{ branch: Branch }>(res, BranchApiError);
  return data.branch;
}

/**
 * Deletes a branch.
 */
export async function deleteBranch(businessId: string, branchId: string): Promise<void> {
  const res = await partnerApi.DELETE('/api/v1/businesses/{id}/branches/{branchId}', {
    params: { path: { id: businessId, branchId } },
  });
  unwrap<void>(res, BranchApiError);
}

export type AddressSuggestion =
  import('@salon/api-client').components['schemas']['BranchAddressSuggestion'];

export async function fetchAddressSuggestions(
  businessId: string,
  query: string,
  countryCode: string,
  city: string,
  signal: AbortSignal,
) {
  return withLookupDeadline(signal, async (requestSignal) => {
    const res = await partnerApi.GET(
      '/api/v1/businesses/{businessId}/branches/address-suggestions',
      {
        params: { path: { businessId }, query: { query, countryCode, ...(city && { city }) } },
        signal: requestSignal,
      },
    );
    return unwrap<{ suggestions: AddressSuggestion[] }>(res, BranchApiError).suggestions;
  });
}

export type BranchLocationAddress =
  import('@salon/api-client').components['schemas']['BranchLocationAddress'];

export async function fetchBranchAddressFromLocation(
  businessId: string,
  point: { latitude: number; longitude: number },
  signal: AbortSignal,
) {
  const res = await partnerApi.POST(
    '/api/v1/businesses/{businessId}/branches/address-from-location',
    {
      params: { path: { businessId } },
      body: point,
      signal,
    },
  );
  return unwrap<{ address: BranchLocationAddress | null }>(res, BranchApiError).address;
}
