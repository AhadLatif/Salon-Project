/**
 * Cross-module contract for resolving booking availability and creating appointments.
 *
 * The marketplace module defines this interface, which is implemented by @salon/appointment.
 * Types are declared locally within marketplace to keep module contracts decoupled.
 */

/** A single public availability slot returned to the browser. */
export interface MarketAvailableSlot {
  staffMemberId: string;
  startsAt: string; // ISO 8601
  endsAt: string; // ISO 8601
}

/** The public booking response envelope. */
export interface MarketAppointment {
  id: string;
  businessId: string;
  branchId: string;
  businessCustomerId: string | null;
  status: string;
  bookingChannel: string;
  scheduledStartAt: string; // ISO 8601
  scheduledEndAt: string; // ISO 8601
  createdAt: string;
  updatedAt: string;
}

/** Request body for creating a public appointment. */
export interface MarketBookingData {
  businessId: string;
  branchId: string;
  userId: string;
  /** From the JWT — used to link/provision the business_customer profile. */
  customerEmail: string;
  /** From the checkout form — required to provision a first-time profile. */
  customerFirstName: string;
  customerLastName?: string | null | undefined;
  customerPhoneNumber?: string | null | undefined;
  scheduledStartAt: string; // ISO 8601
  segments: MarketBookingSegment[];
}

/** A single service segment in a public booking request. */
export interface MarketBookingSegment {
  serviceId: string;
  staffMemberId: string;
  notes?: string | null | undefined;
}

/** Narrow port the marketplace module needs from the appointment module. */
export interface IAppointmentBookingPort {
  getAvailableSlots(
    businessId: string,
    serviceId: string,
    branchId: string,
    date: string,
    staffMemberId?: string,
    additionalServiceIds?: readonly string[],
  ): Promise<MarketAvailableSlot[]>;

  reserveBooking(data: MarketBookingData): Promise<MarketAppointment>;

  listClientBookings?(userId: string): Promise<MarketAppointment[]>;
}
