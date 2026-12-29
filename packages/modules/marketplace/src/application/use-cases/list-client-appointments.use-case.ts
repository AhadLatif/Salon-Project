import type {
  IAppointmentBookingPort,
  MarketAppointment,
} from '../ports/marketplace-booking-port.js';
import type { IMarketplaceQueryService } from '../ports/marketplace-query.port.js';

export interface ClientBookingView extends MarketAppointment {
  businessName: string;
  businessSlug: string;
  branchName: string;
  branchCity: string;
  branchAddressLine1: string;
}

/**
 * Lists the authenticated client's marketplace appointments (upcoming & past),
 * enriched with salon & branch display metadata.
 */
export class ListClientAppointmentsUseCase {
  constructor(
    private readonly marketplaceQueryService: IMarketplaceQueryService,
    private readonly bookingPort: IAppointmentBookingPort,
  ) {}

  async execute(userId: string): Promise<ClientBookingView[]> {
    const bookings = (await this.bookingPort.listClientBookings?.(userId)) ?? [];
    if (bookings.length === 0) return [];

    const branchIds = Array.from(new Set(bookings.map((b) => b.branchId)));
    const summaries =
      (await this.marketplaceQueryService.getBranchSummariesByIds?.(branchIds)) ?? [];
    const byBranchId = new Map(summaries.map((s) => [s.branchId, s]));

    return bookings.map((booking) => {
      const info = byBranchId.get(booking.branchId);
      return {
        ...booking,
        businessName: info?.businessName ?? 'Salon',
        businessSlug: info?.businessSlug ?? '',
        branchName: info?.branchName ?? 'Main Branch',
        branchCity: info?.city ?? '',
        branchAddressLine1: info?.addressLine1 ?? '',
      };
    });
  }
}
