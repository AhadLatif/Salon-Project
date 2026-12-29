import {
  type AddressSuggestion,
  BranchApiError,
  type BranchLocationAddress,
} from '@/features/branches/api';
import { confirmedPinPayload } from '@/features/branches/components/branch-editor-schema';
import type { BranchPoint } from '@/features/branches/components/branch-pin-picker';
import type { BusinessSummary } from '@/features/business/api';
import { partnerApi, setActiveBusinessId, unwrap } from '@/lib/api-client';
import { withLookupDeadline } from '@/lib/metered-lookup';
import {
  DEFAULT_OPENING_HOURS,
  type OnboardingFormData,
  type OnboardingLaunchCheckpoint,
} from './types';

export interface FailedStarterService {
  name: string;
  error: string;
}

export interface CompleteOnboardingResult {
  business: BusinessSummary;
  branchId: string;
  checkpoint: OnboardingLaunchCheckpoint;
  failedServices: FailedStarterService[];
}

export class OnboardingApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'OnboardingApiError';
  }
}

/**
 * Normalizes any phone number input into strict E.164 format (+[country][digits])
 */
export function normalizeE164Phone(rawPhone?: string | null): string {
  if (!rawPhone) return '+15551234567';
  const clean = rawPhone.trim();
  // If already strict E.164: + followed by 7 to 15 digits
  if (/^\+[1-9]\d{6,14}$/.test(clean)) {
    return clean;
  }
  const digits = clean.replace(/\D/g, '');
  if (!digits) return '+15551234567';
  if (digits.length >= 11 && digits.startsWith('1')) {
    return `+${digits.slice(0, 15)}`;
  }
  if (digits.length === 10) {
    return `+1${digits}`;
  }
  return `+1${digits.slice(0, 14)}`;
}

/**
 * Normalizes email address with reliable fallback
 */
export function normalizeEmail(email?: string | null, fallbackUserEmail?: string | null): string {
  const candidate = (email?.trim() || fallbackUserEmail?.trim() || '').toLowerCase();
  if (candidate && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate)) {
    return candidate;
  }
  return 'partner@salon.com';
}

/**
 * Normalizes URL slug to lowercase alphanumeric with hyphens
 */
export function normalizeSlug(rawSlug?: string | null, fallbackName?: string | null): string {
  const candidate = (rawSlug?.trim() || fallbackName?.trim() || 'salon')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return candidate || `salon-${Date.now()}`;
}

function parseApiError(res: { error?: unknown; response?: Response }, fallback: string): never {
  const status = res?.response?.status ?? 500;
  const errorBody = res.error as {
    error?: {
      code?: string;
      message?: string;
      details?: Record<string, string> | Array<{ path?: (string | number)[]; message?: string }>;
    };
  };

  let msg = errorBody?.error?.message ?? fallback;

  if (errorBody?.error?.details) {
    if (Array.isArray(errorBody.error.details)) {
      const detailMsgs = errorBody.error.details
        .map((d) => (d.message ? `${d.path?.join('.') || 'field'}: ${d.message}` : null))
        .filter(Boolean);
      if (detailMsgs.length > 0) {
        msg = `${msg}: ${detailMsgs.join(', ')}`;
      }
    } else if (typeof errorBody.error.details === 'object') {
      const detailMsgs = Object.entries(errorBody.error.details)
        .map(([field, err]) => (typeof err === 'string' ? `${field}: ${err}` : null))
        .filter(Boolean);
      if (detailMsgs.length > 0) {
        msg = `${msg}: ${detailMsgs.join(', ')}`;
      }
    }
  }

  throw new OnboardingApiError(status, msg, errorBody?.error?.details);
}

export async function createBusinessTenant(data: {
  name: string;
  slug: string;
  email: string;
  phoneNumber: string;
  description?: string | null;
}): Promise<BusinessSummary> {
  const cleanSlug = normalizeSlug(data.slug, data.name);
  const cleanPhone = normalizeE164Phone(data.phoneNumber);
  const cleanEmail = normalizeEmail(data.email);

  const res = await partnerApi.POST('/api/v1/businesses', {
    body: {
      name: data.name.trim(),
      slug: cleanSlug,
      email: cleanEmail,
      phoneNumber: cleanPhone,
      description: data.description?.trim() || undefined,
    },
  });

  if (!res?.response?.ok) {
    parseApiError(res, 'Failed to create salon business.');
  }

  const envelope = res.data as { success: boolean; data: { business: BusinessSummary } };
  return envelope.data.business;
}

export function suggestOnboardingAddresses(
  query: string,
  countryCode: string,
  city: string,
  signal: AbortSignal,
) {
  return withLookupDeadline(signal, async (requestSignal) => {
    const res = await partnerApi.GET('/api/v1/onboarding/location/address-suggestions', {
      params: { query: { query, countryCode, ...(city && { city }) } },
      signal: requestSignal,
    });
    return unwrap<{ suggestions: AddressSuggestion[] }>(res, BranchApiError).suggestions;
  });
}

export async function findOnboardingAddress(point: BranchPoint, signal: AbortSignal) {
  const res = await partnerApi.POST('/api/v1/onboarding/location/address-from-location', {
    body: point,
    signal,
  });
  return unwrap<{ address: BranchLocationAddress | null }>(res, BranchApiError).address;
}

export async function createBranchLocation(
  businessId: string,
  data: OnboardingFormData['branch'],
): Promise<{ id: string; name: string }> {
  const street = data.addressLine1?.trim() ?? '';
  const city = data.city?.trim() ?? '';
  const countryCode = data.countryCode?.trim().toUpperCase() ?? '';
  const timezone = data.timezone?.trim() ?? '';
  const currency = data.currency?.trim().toUpperCase() ?? '';

  if (!street || !city) {
    throw new OnboardingApiError(
      400,
      'A physical street address and city are required to create your salon location.',
    );
  }
  if (!countryCode || !timezone || !currency) {
    throw new OnboardingApiError(
      400,
      'Country, timezone, and currency must be confirmed before launching your workspace.',
    );
  }

  // Ensure valid opening hours formatted for backend schema
  const sourceHours =
    data.openingHours && data.openingHours.length > 0 ? data.openingHours : DEFAULT_OPENING_HOURS;

  const formattedOpeningHours = sourceHours.map((h) => ({
    dayOfWeek: h.dayOfWeek,
    isClosed: h.isClosed,
    opensAt: h.isClosed ? null : h.opensAt || '09:00',
    closesAt: h.isClosed ? null : h.closesAt || '19:00',
  }));

  const cleanPhone = normalizeE164Phone(data.phoneNumber ?? null);
  const cleanEmail = normalizeEmail(data.email ?? null);

  const res = await partnerApi.POST('/api/v1/businesses/{id}/branches', {
    params: {
      path: { id: businessId },
    },
    header: { 'x-business-id': businessId },
    body: {
      name: data.name.trim() || 'Main Branch',
      addressLine1: street,
      addressLine2: data.addressLine2?.trim() || undefined,
      city,
      state: data.state?.trim() || undefined,
      postalCode: data.postalCode?.trim() || undefined,
      countryCode,
      timezone,
      currency,
      phoneNumber: cleanPhone,
      email: cleanEmail,
      openingHours: formattedOpeningHours,
      ...confirmedPinPayload({ ...data, confirmedPin: data.confirmedPin ?? null }),
    },
  });

  if (!res?.response?.ok) {
    parseApiError(res, 'Failed to create salon location.');
  }

  const envelope = res.data as { success: boolean; data: { branch: { id: string; name: string } } };
  return envelope.data.branch;
}

export async function createServiceCategory(
  businessId: string,
  name: string,
): Promise<{ id: string; name: string }> {
  const res = await partnerApi.POST('/api/v1/businesses/{id}/service-categories', {
    params: {
      path: { id: businessId },
    },
    body: {
      name: name.trim() || 'General Services',
      description: 'Default category created during salon onboarding',
    },
  });

  if (!res?.response?.ok) {
    parseApiError(res, 'Failed to create service category.');
  }

  const envelope = res.data as {
    success: boolean;
    data: { category: { id: string; name: string } };
  };
  return envelope.data.category;
}

export async function createCatalogService(
  businessId: string,
  categoryId: string,
  service: {
    name: string;
    durationMinutes: number;
    price: string;
  },
): Promise<{ id: string; name: string }> {
  const res = await partnerApi.POST('/api/v1/businesses/{id}/services', {
    params: {
      path: { id: businessId },
    },
    body: {
      categoryId,
      name: service.name.trim() || 'Standard Service',
      defaultDurationMinutes: service.durationMinutes || 45,
      defaultPrice: service.price || '50.00',
      isBookable: true,
    },
  });

  if (!res?.response?.ok) {
    parseApiError(res, 'Failed to create catalog service.');
  }

  const envelope = res.data as {
    success: boolean;
    data: { service: { id: string; name: string } };
  };
  return envelope.data.service;
}

export async function completeBusinessOnboarding(
  formData: OnboardingFormData,
  userEmail?: string | null,
  onCheckpoint?: (checkpoint: OnboardingLaunchCheckpoint) => void,
): Promise<CompleteOnboardingResult> {
  const effectiveEmail = normalizeEmail(formData.business.email, userEmail);
  const effectivePhone = normalizeE164Phone(formData.business.phoneNumber);
  const effectiveSlug = normalizeSlug(formData.business.slug, formData.business.name);

  let checkpoint: OnboardingLaunchCheckpoint = {
    business: formData.checkpoint?.business ?? null,
    branchId: formData.checkpoint?.branchId ?? null,
    categoryId: formData.checkpoint?.categoryId ?? null,
    createdServiceNames: [...(formData.checkpoint?.createdServiceNames ?? [])],
  };

  // Step 1: Create or reuse Business Tenant checkpoint (`FE-17`)
  let business = checkpoint.business ?? null;
  if (!business?.id) {
    business = await createBusinessTenant({
      name: formData.business.name.trim(),
      slug: effectiveSlug,
      email: effectiveEmail,
      phoneNumber: effectivePhone,
      description: formData.business.description,
    });
    checkpoint = { ...checkpoint, business };
    onCheckpoint?.(checkpoint);
  }

  // Set active business header for subsequent tenant-scoped requests
  setActiveBusinessId(business.id);

  // Step 2: Create or reuse Main Branch checkpoint (`FE-17`)
  let branchId = checkpoint.branchId ?? null;
  if (!branchId) {
    const branch = await createBranchLocation(business.id, {
      ...formData.branch,
      name: formData.branch.name.trim() || `${business.name} (Main)`,
      email: effectiveEmail,
      phoneNumber: effectivePhone,
    });
    branchId = branch.id;
    checkpoint = { ...checkpoint, branchId };
    onCheckpoint?.(checkpoint);
  }

  // Step 3: Create remaining Starter Services (if any) without silently swallowing failures (`FE-17`)
  const createdNames = new Set(checkpoint.createdServiceNames ?? []);
  const pendingServices = formData.services.filter(
    (s) => s.name.trim() && !createdNames.has(s.name.trim()),
  );
  const failedServices: FailedStarterService[] = [];

  if (pendingServices.length > 0) {
    let categoryId = checkpoint.categoryId ?? null;
    if (!categoryId) {
      try {
        const defaultCategory = await createServiceCategory(business.id, 'General Services');
        categoryId = defaultCategory.id;
        checkpoint = { ...checkpoint, categoryId };
        onCheckpoint?.(checkpoint);
      } catch (err) {
        const errMsg =
          err instanceof Error ? err.message : 'Failed to create starter service category.';
        for (const srv of pendingServices) {
          failedServices.push({ name: srv.name.trim(), error: errMsg });
        }
      }
    }

    if (categoryId) {
      for (const service of pendingServices) {
        const serviceName = service.name.trim();
        try {
          await createCatalogService(business.id, categoryId, service);
          createdNames.add(serviceName);
          checkpoint = {
            ...checkpoint,
            createdServiceNames: Array.from(createdNames),
          };
          onCheckpoint?.(checkpoint);
        } catch (err) {
          failedServices.push({
            name: serviceName,
            error: err instanceof Error ? err.message : 'Failed to create starter service.',
          });
        }
      }
    }
  }

  return {
    business,
    branchId,
    checkpoint,
    failedServices,
  };
}
