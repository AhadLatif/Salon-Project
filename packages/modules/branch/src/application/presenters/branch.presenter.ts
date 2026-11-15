import type { BranchEntity } from '../../domain/entities/branch.entity.js';

/**
 * Public response format for branch opening hours.
 * Strips database-internal tracking fields (branchId, timestamps) because the
 * frontend only needs the day-of-week and open/close times to render the schedule.
 */
export interface BranchOpeningHourResponse {
  dayOfWeek: number;
  shiftName: string | null;
  isClosed: boolean;
  opensAt: string | null;
  closesAt: string | null;
}

export interface BranchResponse {
  id: string;
  businessId: string;
  name: string;
  phoneNumber: string | null;
  email: string | null;
  timezone: string;
  currency: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string | null;
  postalCode: string | null;
  countryCode: string;
  latitude: string | null;
  longitude: string | null;
  status: string;
  isPublished: boolean;
  openingHours: BranchOpeningHourResponse[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Maps a branch entity into an API response object.
 * Acts as the module's single exit boundary so internal database changes don't
 * accidentally leak out to HTTP clients.
 */
export function toBranchResponse(branch: BranchEntity): BranchResponse {
  return {
    id: branch.id,
    businessId: branch.businessId,
    name: branch.name,
    phoneNumber: branch.phoneNumber,
    email: branch.email,
    timezone: branch.timezone,
    currency: branch.currency,
    addressLine1: branch.addressLine1,
    addressLine2: branch.addressLine2,
    city: branch.city,
    state: branch.state,
    postalCode: branch.postalCode,
    countryCode: branch.countryCode,
    latitude: branch.latitude,
    longitude: branch.longitude,
    status: branch.status,
    isPublished: branch.isPublished,
    // Deliberately narrows each hours row (see the note above).
    openingHours: branch.openingHours.map((h) => ({
      dayOfWeek: h.dayOfWeek,
      shiftName: h.shiftName,
      isClosed: h.isClosed,
      opensAt: h.opensAt,
      closesAt: h.closesAt,
    })),
    createdAt: branch.createdAt,
    updatedAt: branch.updatedAt,
  };
}
