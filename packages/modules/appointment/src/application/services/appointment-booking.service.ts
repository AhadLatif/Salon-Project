import type {
  CreateAppointmentData,
  CreateAppointmentSegment,
  IAppointmentRepository,
} from '../../application/ports/appointment-repository.port.js';
import type { ICustomerProvisioningPort } from '../../application/ports/customer-provisioning.port.js';
import type { CreateAppointmentUseCase } from '../../application/use-cases/create-appointment.use-case.js';
import type { GetAvailabilityUseCase } from '../../application/use-cases/get-availability.use-case.js';
import type { AppointmentEntity } from '../../domain/entities/appointment.entity.js';

/**
 * Structural mirror of the marketplace module's `MarketBookingData` payload.
 *
 * Declared here (not imported from `@salon/marketplace`) so the appointment
 * module's dependency graph stays within its allowed boundary
 * (Customer, Staff, Service, Branch — see .dependency-cruiser.cjs).
 */
interface MarketplaceBookingRequest {
  businessId: string;
  branchId: string;
  userId: string;
  customerEmail: string;
  customerFirstName: string;
  customerLastName?: string | null | undefined;
  customerPhoneNumber?: string | null | undefined;
  scheduledStartAt: string;
  segments: Array<{
    serviceId: string;
    staffMemberId: string;
    notes?: string | null | undefined;
  }>;
}

/**
 * Appointment-engine adapter that the marketplace module consumes.
 *
 * Exposes two narrow operations through the marketplace's
 * `IAppointmentBookingPort` contract:
 *   getAvailableSlots(...) -> reuse the existing availability algorithm
 *   reserveBooking(...)    -> resolve-or-provision the authenticated
 *                             business_customer, then atomically book with
 *                             booking_channel='marketplace'
 *
 * The appointment module owns the booking engine and is the single writer of
 * appointment state; the marketplace module never reads or writes appointment
 * tables itself (DECISION-006). The marketplace module declares this
 * interface and the appointment module satisfies it structurally, so no
 * hand-rolled adapter lives in the app-level router; wiring happens in
 * apps/api/src/http/routes/index.ts.
 */
export class AppointmentBookingService {
  constructor(
    private readonly customerProvisioner: ICustomerProvisioningPort,
    private readonly availabilityUseCase: GetAvailabilityUseCase,
    private readonly createAppointmentUseCase: CreateAppointmentUseCase,
    private readonly appointmentRepository: Pick<IAppointmentRepository, 'listByClientUserId'>,
  ) {}

  async listClientBookings(userId: string) {
    if (!this.appointmentRepository.listByClientUserId) {
      return [];
    }
    const items = await this.appointmentRepository.listByClientUserId(userId);
    return items.map((appt) => this.toAppointmentResponse(appt));
  }

  async getAvailableSlots(
    businessId: string,
    serviceId: string,
    branchId: string,
    date: string,
    staffMemberId?: string,
    additionalServiceIds?: readonly string[],
  ) {
    const slots = await this.availabilityUseCase.execute({
      businessId,
      serviceId,
      branchId,
      date,
      staffMemberId,
      additionalServiceIds,
      publicBooking: true,
    });

    return slots.map((slot) => ({
      staffMemberId: slot.staffMemberId,
      startsAt: slot.startsAt.toISOString(),
      endsAt: slot.endsAt.toISOString(),
    }));
  }

  async reserveBooking(data: MarketplaceBookingRequest) {
    // 1. Validation-First (Fail Fast, Mutate Last / DECISION-010 / M-01):
    //    Validate branch existence, service/staff active status, bookability,
    //    operating hours, shifts, and time-off BEFORE creating or mutating any
    //    customer records in the tenant CRM.
    await this.createAppointmentUseCase.validatePreconditions({
      businessId: data.businessId,
      branchId: data.branchId,
      scheduledStartAt: new Date(data.scheduledStartAt),
      bookingChannel: 'marketplace',
      segments: data.segments.map((seg) => ({
        serviceId: seg.serviceId,
        staffMemberId: seg.staffMemberId,
        overrideDurationMinutes: undefined, // Public caller cannot override duration
        notes: seg.notes,
      })),
    });

    // 2. Resolve OR provision the customer profile for the authenticated user.
    //    Reached only after EVERY precondition — branch, service/staff status,
    //    bookability, hours, shifts, time-off AND slot availability — has passed,
    //    so a failed booking never mutates the tenant CRM (M-01).
    const { customer, created } = await this.customerProvisioner.execute({
      businessId: data.businessId,
      userId: data.userId,
      firstName: data.customerFirstName,
      lastName: data.customerLastName,
      email: data.customerEmail,
      phoneNumber: data.customerPhoneNumber,
    });

    // 3. Delegate to the existing booking engine (marketplace -> pending).
    //    M-01 residual-race guard: a concurrent first-time booking can win the
    //    GiST slot here, AFTER we just minted a customer row (created === true).
    //    `reserve()` is atomic, so any throw means NO appointment references this
    //    customer — it is a guaranteed orphan. Compensate by deleting ONLY the
    //    row we just created. A found/claimed/raced profile (created === false)
    //    is never touched, and the tenant-scoped, FK-protected delete preserves
    //    the row if a concurrent booking already claimed it.
    try {
      const appointment = await this.createAppointmentUseCase.execute(
        this.buildCreateAppointmentData(data, customer.id),
      );

      // 4. Map the domain entity -> public DTO shape.
      return this.toAppointmentResponse(appointment);
    } catch (error) {
      if (created) {
        try {
          await this.customerProvisioner.deleteProvisionedOrphan(data.businessId, customer.id);
        } catch {
          // Compensation is best-effort: never let a cleanup failure mask the
          // original booking error the client must see.
        }
      }
      throw error;
    }
  }

  /** Slots are fully resolved by `create-appointment.use-case.execute`; the mapping
   *  below is only the immutable caller-side fields. */
  private buildSegments(
    segments: MarketplaceBookingRequest['segments'],
  ): CreateAppointmentSegment[] {
    return segments.map((seg) => ({
      serviceId: seg.serviceId,
      staffMemberId: seg.staffMemberId,
      overrideDurationMinutes: undefined, // M-02: Public caller cannot override duration
      notes: seg.notes,
    }));
  }

  private buildCreateAppointmentData(
    data: MarketplaceBookingRequest,
    businessCustomerId: string,
  ): CreateAppointmentData {
    return {
      businessId: data.businessId,
      branchId: data.branchId,
      scheduledStartAt: new Date(data.scheduledStartAt),
      bookingChannel: 'marketplace',
      businessCustomerId,
      createdByUserId: data.userId,
      createdByBusinessMemberId: null,
      segments: this.buildSegments(data.segments),
    };
  }

  private toAppointmentResponse(appointment: AppointmentEntity) {
    return {
      id: appointment.id,
      businessId: appointment.businessId,
      branchId: appointment.branchId,
      businessCustomerId: appointment.businessCustomerId,
      status: appointment.status,
      bookingChannel: appointment.bookingChannel,
      scheduledStartAt: appointment.scheduledStartAt.toISOString(),
      scheduledEndAt: appointment.scheduledEndAt.toISOString(),
      createdAt: appointment.createdAt.toISOString(),
      updatedAt: appointment.updatedAt.toISOString(),
    };
  }
}
