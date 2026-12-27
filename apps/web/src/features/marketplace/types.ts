/**
 * Type definitions for the public B2C Marketplace domain.
 * Derived from the OpenAPI schema contracts in `@salon/api-client`.
 */

export interface MarketplaceOpeningHour {
  id: string;
  branchId: string;
  dayOfWeek: number;
  opensAt: string | null;
  closesAt: string | null;
  isClosed: boolean;
}

export interface MarketplaceBranch {
  id: string;
  name: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string | null;
  postalCode: string | null;
  countryCode: string;
  latitude: string | null;
  longitude: string | null;
  timezone: string;
  currency: string;
  openingHours?: MarketplaceOpeningHour[];
}

export interface MarketplaceService {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  defaultPrice: string;
  categoryId: string | null;
  categoryName: string | null;
}

export interface MarketplaceStaff {
  id: string;
  displayName: string;
  jobTitle: string | null;
  biography: string | null;
}

export interface PublicBusinessDetail {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  socialLinks: Record<string, string> | null;
  branches: MarketplaceBranch[];
  services?: MarketplaceService[];
  staff?: MarketplaceStaff[];
}

export interface MarketplaceSearchResultItem {
  businessId: string;
  businessName: string;
  businessSlug: string;
  branchId: string;
  branchName: string;
  city: string;
  addressLine1: string;
  latitude: string | null;
  longitude: string | null;
  distanceMeters: number | null;
}

export interface MarketplaceSearchMeta {
  total: number;
  limit: number;
  offset: number;
}

export interface MarketplaceViewport {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface MarketplaceSearchParams {
  viewport?: MarketplaceViewport;
  q?: string;
  lat?: number | null;
  lng?: number | null;
  radius?: number;
  city?: string;
  sort?: 'distance' | 'newest';
  page?: number;
  limit?: number;
}

export interface MarketplaceAvailableSlot {
  staffMemberId: string;
  startsAt: string;
  endsAt: string;
}

export interface MarketplaceBookingSegmentInput {
  serviceId: string;
  staffMemberId: string;
  notes?: string | null;
}

export interface CreatePublicAppointmentInput {
  businessId: string;
  branchId: string;
  customerFirstName: string;
  customerLastName?: string | null;
  customerPhoneNumber?: string | null;
  scheduledStartAt: string;
  segments: MarketplaceBookingSegmentInput[];
}

export interface MarketplaceCreatedAppointment {
  id: string;
  businessId: string;
  branchId: string;
  customerId: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  status: 'pending';
  bookingChannel: 'marketplace';
}

export interface ClientBookingItem {
  id: string;
  businessId: string;
  branchId: string;
  businessCustomerId: string | null;
  status: string;
  bookingChannel: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  createdAt: string;
  updatedAt: string;
  businessName: string;
  businessSlug: string;
  branchName: string;
  branchCity: string;
  branchAddressLine1: string;
}

export type MarketplaceCategoryFilter =
  | 'all'
  | 'hair'
  | 'nails'
  | 'barbershop'
  | 'spa'
  | 'massage'
  | 'brows-lashes'
  | 'facials';
