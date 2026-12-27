import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, clientApi, unwrap } from '@/lib/api-client';
import { meteredLookupOptions, withLookupDeadline } from '@/lib/metered-lookup';
import type {
  ClientBookingItem,
  CreatePublicAppointmentInput,
  MarketplaceAvailableSlot,
  MarketplaceCreatedAppointment,
  MarketplaceSearchMeta,
  MarketplaceSearchParams,
  MarketplaceSearchResultItem,
  PublicBusinessDetail,
} from './types';

export class MarketplaceApiError extends ApiError {
  constructor(status: number, message: string, details?: Record<string, string>) {
    super(status, message, details);
    this.name = 'MarketplaceApiError';
  }
}

export const marketplaceKeys = {
  all: ['marketplace'] as const,
  startingCity: () => [...marketplaceKeys.all, 'starting-city'] as const,
  cities: () => [...marketplaceKeys.all, 'cities'] as const,
  places: (cityId: string | undefined, query: string) =>
    ['marketplace-place-suggestions', cityId, query] as const,
  businesses: (offset = 0, limit = 20) =>
    [...marketplaceKeys.all, 'businesses', { offset, limit }] as const,
  salon: (slug: string) => [...marketplaceKeys.all, 'salon', slug] as const,
  search: (params: MarketplaceSearchParams) => [...marketplaceKeys.all, 'search', params] as const,
  myAppointments: () => [...marketplaceKeys.all, 'my-appointments'] as const,
  availability: (
    businessId: string,
    serviceId: string,
    branchId: string,
    date: string,
    staffMemberId?: string,
    additionalServiceIds?: string,
  ) =>
    [
      ...marketplaceKeys.all,
      'availability',
      { businessId, serviceId, branchId, date, staffMemberId, additionalServiceIds },
    ] as const,
};

export type MarketplacePlace =
  import('@salon/api-client').components['schemas']['MarketplacePlace'];

export function useMarketplacePlaceSuggestions(query: string, cityId?: string) {
  return useQuery({
    queryKey: marketplaceKeys.places(cityId, query),
    enabled: query.length >= 3,
    ...meteredLookupOptions,
    queryFn: ({ signal }) =>
      withLookupDeadline(signal, async (requestSignal) => {
        const res = await clientApi.GET('/api/v1/marketplace/place-suggestions', {
          params: { query: { query, cityId } },
          signal: requestSignal,
          cache: 'no-store',
        });
        return unwrap<{ suggestions: MarketplacePlace[] }>(res, MarketplaceApiError).suggestions;
      }),
  });
}

/**
 * Fetches a list of published marketplace businesses with their branches and services.
 */
export async function fetchMarketplaceBusinesses(
  options?: { offset?: number; limit?: number },
  signal?: AbortSignal,
): Promise<{ businesses: PublicBusinessDetail[]; meta: { total: number } }> {
  const res = await clientApi.GET('/api/v1/marketplace/businesses', {
    params: {
      query: {
        offset: options?.offset ?? 0,
        limit: options?.limit ?? 20,
      },
    },
    signal,
  });

  const businesses = unwrap<PublicBusinessDetail[]>(res, MarketplaceApiError) ?? [];
  const meta = (res.data as { meta?: { total?: number } } | undefined)?.meta;

  return {
    businesses,
    meta: { total: meta?.total ?? businesses.length },
  };
}

/**
 * Hook to retrieve published salons for discovery feed.
 */
export function useMarketplaceBusinesses(options?: { offset?: number; limit?: number }) {
  return useQuery({
    queryKey: marketplaceKeys.businesses(options?.offset, options?.limit),
    queryFn: ({ signal }) => fetchMarketplaceBusinesses(options, signal),
    staleTime: 60 * 1000,
  });
}

/**
 * Executes a geospatial and trigram text search across published salons.
 */
export async function searchMarketplace(
  params: MarketplaceSearchParams,
  signal?: AbortSignal,
): Promise<{ items: MarketplaceSearchResultItem[]; meta: MarketplaceSearchMeta }> {
  const res = await clientApi.GET('/api/v1/marketplace/search', {
    params: {
      query: {
        q: params.q?.trim() || undefined,
        lat: params.lat ?? undefined,
        lng: params.lng ?? undefined,
        radius: params.radius ?? undefined,
        ...params.viewport,
        city: params.city?.trim() || undefined,
        sort: params.sort ?? undefined,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      },
    },
    signal,
    cache: params.lat !== undefined || params.viewport ? 'no-store' : undefined,
  });

  const items = unwrap<MarketplaceSearchResultItem[]>(res, MarketplaceApiError) ?? [];
  const meta = (res.data as { meta?: MarketplaceSearchMeta } | undefined)?.meta;

  return {
    items,
    meta: meta ?? { total: items.length, limit: params.limit ?? 20, offset: 0 },
  };
}

/**
 * Hook to search salons by query, location, or coordinates.
 */
export function useMarketplaceSearch(params: MarketplaceSearchParams, enabled: boolean = true) {
  type Result = Awaited<ReturnType<typeof searchMarketplace>>;
  return useQuery<Result, Error, Result, ReturnType<typeof marketplaceKeys.search>>({
    queryKey: marketplaceKeys.search(params),
    queryFn: ({ signal }) => searchMarketplace(params, signal),
    enabled,
    staleTime: 30 * 1000,
    ...(params.viewport
      ? {
          placeholderData: (data, previous) => {
            const previousParams = previous?.queryKey[2];
            return previousParams?.city === params.city && previousParams?.q === params.q
              ? data
              : undefined;
          },
        }
      : {}),
    ...(params.lat !== undefined || params.viewport ? { gcTime: 0 } : {}),
  });
}

/**
 * Fetches the full public salon profile by unique slug.
 */
export async function fetchPublicSalon(
  slug: string,
  signal?: AbortSignal,
): Promise<PublicBusinessDetail> {
  const res = await clientApi.GET('/api/v1/marketplace/businesses/{slug}', {
    params: {
      path: { slug },
    },
    signal,
  });

  return unwrap<PublicBusinessDetail>(res, MarketplaceApiError);
}

/**
 * Hook to fetch single salon profile by slug (e.g., for `/a/[slug]`).
 */
export function usePublicSalon(slug: string | null | undefined) {
  return useQuery({
    queryKey: marketplaceKeys.salon(slug || ''),
    queryFn: ({ signal }) => {
      if (!slug) throw new Error('Salon slug is required');
      return fetchPublicSalon(slug, signal);
    },
    enabled: Boolean(slug),
    staleTime: 60 * 1000,
  });
}

/**
 * Fetches real-time slot availability for a specific service and date.
 */
export async function fetchPublicAvailability(
  params: {
    businessId: string;
    serviceId: string;
    branchId: string;
    date: string;
    staffMemberId?: string;
    additionalServiceIds?: string | undefined;
  },
  signal?: AbortSignal,
): Promise<MarketplaceAvailableSlot[]> {
  const res = await clientApi.GET(
    '/api/v1/marketplace/public/businesses/{businessId}/services/{serviceId}/availability',
    {
      params: {
        path: {
          businessId: params.businessId,
          serviceId: params.serviceId,
        },
        query: {
          branchId: params.branchId,
          date: params.date,
          staffMemberId: params.staffMemberId || undefined,
          additionalServiceIds: params.additionalServiceIds,
        },
      },
      signal,
    },
  );

  const data = unwrap<{ slots: MarketplaceAvailableSlot[] }>(res, MarketplaceApiError);
  return data?.slots ?? [];
}

/**
 * Hook to retrieve open appointment slots.
 */
export function usePublicAvailability(
  params: {
    businessId?: string;
    serviceId?: string;
    branchId?: string;
    date?: string;
    staffMemberId?: string;
    additionalServiceIds?: string | undefined;
  },
  enabled: boolean = true,
) {
  const hasRequired = Boolean(
    params.businessId && params.serviceId && params.branchId && params.date,
  );

  return useQuery({
    queryKey: marketplaceKeys.availability(
      params.businessId || '',
      params.serviceId || '',
      params.branchId || '',
      params.date || '',
      params.staffMemberId,
      params.additionalServiceIds,
    ),
    queryFn: ({ signal }) => {
      if (!params.businessId || !params.serviceId || !params.branchId || !params.date) {
        throw new Error('Missing required availability lookup parameters');
      }
      return fetchPublicAvailability(
        {
          businessId: params.businessId,
          serviceId: params.serviceId,
          branchId: params.branchId,
          date: params.date,
          staffMemberId: params.staffMemberId,
          additionalServiceIds: params.additionalServiceIds,
        },
        signal,
      );
    },
    enabled: enabled && hasRequired,
    staleTime: 10 * 1000,
  });
}

/**
 * Fetches the authenticated client's marketplace appointments (upcoming & past).
 */
export async function fetchClientAppointments(signal?: AbortSignal): Promise<ClientBookingItem[]> {
  const res = await clientApi.GET('/api/v1/marketplace/public/appointments', { signal });
  const data = unwrap<{ appointments: ClientBookingItem[] }>(res, MarketplaceApiError);
  return data?.appointments ?? [];
}

/**
 * Hook to retrieve the authenticated client's upcoming and past bookings.
 */
export function useClientAppointments(enabled = true) {
  return useQuery({
    queryKey: marketplaceKeys.myAppointments(),
    queryFn: ({ signal }) => fetchClientAppointments(signal),
    enabled,
    staleTime: 30 * 1000,
  });
}

/**
 * Submits an appointment reservation through the public marketplace endpoint.
 */
export async function createPublicAppointment(
  payload: CreatePublicAppointmentInput,
): Promise<MarketplaceCreatedAppointment> {
  const res = await clientApi.POST('/api/v1/marketplace/public/appointments', {
    body: {
      businessId: payload.businessId,
      branchId: payload.branchId,
      customerFirstName: payload.customerFirstName,
      customerLastName: payload.customerLastName ?? undefined,
      customerPhoneNumber: payload.customerPhoneNumber ?? undefined,
      scheduledStartAt: payload.scheduledStartAt,
      segments: payload.segments.map((seg) => ({
        serviceId: seg.serviceId,
        staffMemberId: seg.staffMemberId,
        notes: seg.notes ?? undefined,
      })),
    },
  });

  const data = unwrap<{ appointment: MarketplaceCreatedAppointment }>(res, MarketplaceApiError);
  return data.appointment;
}

/**
 * Mutation hook for public appointment checkout.
 */
export function useCreatePublicAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreatePublicAppointmentInput) => createPublicAppointment(payload),
    onSuccess: (_, _vars) => {
      queryClient.invalidateQueries({
        queryKey: marketplaceKeys.all,
      });
    },
  });
}

export function useMarketplaceStartingCity(enabled: boolean) {
  return useQuery({
    queryKey: marketplaceKeys.startingCity(),
    queryFn: async ({ signal }) => {
      try {
        const res = await clientApi.GET('/api/v1/marketplace/starting-city', {
          signal,
          cache: 'no-store',
        });
        return unwrap<{ city: { id: string; name: string } | null }>(res, MarketplaceApiError).city;
      } catch (error) {
        signal.throwIfAborted();
        if (error instanceof Error) return null;
        throw error;
      }
    },
    enabled,
    retry: false,
    networkMode: 'always',
    staleTime: 10 * 60_000,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
}

export function useMarketplaceCities() {
  return useQuery({
    queryKey: marketplaceKeys.cities(),
    queryFn: async ({ signal }) => {
      const res = await clientApi.GET('/api/v1/marketplace/cities', { signal });
      return unwrap<{
        cities: import('@salon/api-client').components['schemas']['MarketplaceCity'][];
      }>(res, MarketplaceApiError).cities;
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
}
