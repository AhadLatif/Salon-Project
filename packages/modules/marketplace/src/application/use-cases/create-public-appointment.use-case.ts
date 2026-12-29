import { ResourceNotFoundError, ValidationError } from '@salon/shared';
import type {
  IAppointmentBookingPort,
  MarketAppointment,
  MarketBookingSegment,
} from '../ports/marketplace-booking-port.js';
import type { IMarketplaceQueryService } from '../ports/marketplace-query.port.js';

const MIN_ADVANCE_NOTICE_MS = 15 * 60 * 1000;
const MAX_BOOKING_HORIZON_MS = 60 * 24 * 60 * 60 * 1000;

/**
 * Reserves an appointment through the public marketplace booking flow.
 *
 * Enforces marketplace booking window bounds (M-04), publication visibility (M-03),
 * before delegating slot reservation and pending limits to the appointment engine.
 */
export class CreatePublicAppointmentUseCase {
  constructor(
    private readonly marketplaceQueryService: IMarketplaceQueryService,
    private readonly bookingPort: IAppointmentBookingPort,
  ) {}

  async execute(params: {
    businessId: string;
    branchId: string;
    userId: string;
    customerEmail: string;
    customerFirstName: string;
    customerLastName?: string | null | undefined;
    customerPhoneNumber?: string | null | undefined;
    scheduledStartAt: string;
    segments: MarketBookingSegment[];
  }): Promise<MarketAppointment> {
    const {
      businessId,
      branchId,
      userId,
      customerEmail,
      customerFirstName,
      customerLastName,
      customerPhoneNumber,
      scheduledStartAt,
      segments,
    } = params;

    const startMs = new Date(scheduledStartAt).getTime();
    const nowMs = Date.now();
    if (Number.isNaN(startMs) || startMs < nowMs + MIN_ADVANCE_NOTICE_MS) {
      throw new ValidationError('Appointments must be booked at least 15 minutes in advance', {
        scheduledStartAt: 'Must be at least 15 minutes in the future',
      });
    }
    if (startMs > nowMs + MAX_BOOKING_HORIZON_MS) {
      throw new ValidationError('Appointments cannot be booked more than 60 days in advance', {
        scheduledStartAt: 'Must be within 60 days from now',
      });
    }

    const isBookable = await this.marketplaceQueryService.isBranchPubliclyBookable(
      businessId,
      branchId,
    );
    if (!isBookable) {
      throw new ResourceNotFoundError('Salon location is not available for public booking');
    }

    return this.bookingPort.reserveBooking({
      businessId,
      branchId,
      userId,
      customerEmail,
      customerFirstName,
      customerLastName,
      customerPhoneNumber,
      scheduledStartAt,
      segments,
    });
  }
}
