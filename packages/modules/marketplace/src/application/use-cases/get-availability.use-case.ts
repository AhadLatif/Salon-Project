import { ResourceNotFoundError } from '@salon/shared';
import type {
  IAppointmentBookingPort,
  MarketAvailableSlot,
} from '../ports/marketplace-booking-port.js';
import type { IMarketplaceQueryService } from '../ports/marketplace-query.port.js';

/**
 * Queries available booking slots for a service at a specific branch and date.
 *
 * Availability lookups are public and do not require user authentication,
 * but still require both business and branch to be active and published (M-03).
 */
export class GetAvailabilityUseCase {
  constructor(
    private readonly marketplaceQueryService: IMarketplaceQueryService,
    private readonly bookingPort: IAppointmentBookingPort,
  ) {}

  async execute(params: {
    businessId: string;
    serviceId: string;
    branchId: string;
    date: string;
    staffMemberId?: string | undefined;
    additionalServiceIds?: readonly string[] | undefined;
  }): Promise<MarketAvailableSlot[]> {
    const { businessId, serviceId, branchId, date, staffMemberId } = params;

    const isBookable = await this.marketplaceQueryService.isBranchPubliclyBookable(
      businessId,
      branchId,
    );
    if (!isBookable) {
      throw new ResourceNotFoundError('Salon location is not available for public booking');
    }

    return this.bookingPort.getAvailableSlots(
      businessId,
      serviceId,
      branchId,
      date,
      staffMemberId,
      params.additionalServiceIds,
    );
  }
}
