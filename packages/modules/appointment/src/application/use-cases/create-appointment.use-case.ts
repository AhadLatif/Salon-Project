import {
  ConflictError,
  ForbiddenError,
  ResourceNotFoundError,
  ValidationError,
} from '@salon/shared';
import type { AppointmentEntity } from '../../domain/entities/appointment.entity.js';
import { computeTimedSegments } from '../../domain/services/segment-timing.js';
import type {
  CreateAppointmentData,
  CreateAppointmentSegment,
  IAppointmentRepository,
  ResolvedAppointmentSegment,
} from '../ports/appointment-repository.port.js';
import type {
  IBranchValidator,
  IBusinessMemberValidator,
  ICustomerValidator,
  IServiceValidator,
  IStaffValidator,
} from '../ports/appointment-validators.port.js';
import { AppointmentAvailabilityGuard } from '../services/appointment-availability.guard.js';

/**
 * Creates a new appointment by booking one or more service segments
 * onto a staff member's calendar.
 *
 * Responsibilities:
 *  1. Validates tenant-scoped entity ownership (branch, customer, staff,
 *     service, created-by member) via narrow validator ports.
 *  2. Resolves historical service & staff snapshots via domain query ports
 *     in the application layer (maintaining strict module boundaries).
 *  3. Enforces branch hours, staff shifts, time-off, and branch service
 *     bookability via AppointmentAvailabilityGuard.
 *  4. Delegates to `IAppointmentRepository.reserve()` with resolved snapshots
 *     for atomic persistence across appointment-owned tables.
 *  5. Maps SQLSTATE 23P01 (GiST EXCLUDE violation) → ConflictError
 *     inside the repository via `handleExclusionViolation`.
 */

export interface ValidateBookingPreconditionsData {
  businessId: string;
  branchId: string;
  scheduledStartAt: Date;
  bookingChannel: 'marketplace' | 'business_dashboard' | 'walk_in';
  segments: CreateAppointmentSegment[];
}

export class CreateAppointmentUseCase {
  private readonly availabilityGuard: AppointmentAvailabilityGuard;

  constructor(
    private readonly appointmentRepository: IAppointmentRepository,
    private readonly branchValidator: IBranchValidator,
    private readonly customerValidator: ICustomerValidator,
    private readonly staffValidator: IStaffValidator,
    private readonly serviceValidator: IServiceValidator,
    private readonly businessMemberValidator: IBusinessMemberValidator,
    availabilityGuard?: AppointmentAvailabilityGuard,
  ) {
    this.availabilityGuard =
      availabilityGuard ??
      new AppointmentAvailabilityGuard(
        this.branchValidator,
        this.staffValidator,
        this.serviceValidator,
      );
  }

  /**
   * Validates booking preconditions without requiring a customer ID.
   * Checks branch ownership, service/staff active status, bookability,
   * operating hours, shifts, and time-off.
   *
   * Used by AppointmentBookingService for "Fail Fast, Mutate Last" execution
   * to guarantee zero customer state mutation if booking preconditions fail.
   */
  async validatePreconditions(data: ValidateBookingPreconditionsData): Promise<void> {
    const { timedResolvedSegments, scheduledEndAt } = await this.resolveAndValidateSegments(
      data.businessId,
      data.branchId,
      data.scheduledStartAt,
      data.bookingChannel,
      data.segments,
    );

    // M-01 "Fail Fast, Mutate Last": an already-occupied slot must fail BEFORE
    // any customer record is created. The GiST EXCLUDE constraint in `reserve()`
    // stays the authoritative, atomic arbiter for the true-race case; this read
    // simply moves the common, deterministic conflict in front of the mutation.
    await this.assertSlotAvailable(
      data.businessId,
      data.scheduledStartAt,
      scheduledEndAt,
      timedResolvedSegments,
    );
  }

  /**
   * Rejects a booking whose buffer-aware occupied interval overlaps an existing
   * allocation for the same staff member. Mirrors the GiST `no_staff_time_overlap`
   * semantics so the pre-flight read and the atomic write agree.
   */
  private async assertSlotAvailable(
    businessId: string,
    scheduledStartAt: Date,
    scheduledEndAt: Date,
    segments: ResolvedAppointmentSegment[],
  ): Promise<void> {
    const staffMemberIds = Array.from(new Set(segments.map((s) => s.staffMemberId)));

    // Widen the window so allocations touching the buffer-aware edges are still
    // returned; the exact per-segment overlap test below decides the conflict.
    const windowStart = new Date(scheduledStartAt.getTime() - 86_400_000);
    const windowEnd = new Date(scheduledEndAt.getTime() + 86_400_000);

    const occupied = await this.appointmentRepository.findOccupiedAllocations(
      businessId,
      staffMemberIds,
      windowStart,
      windowEnd,
    );

    for (const segment of segments) {
      const clash = occupied.find(
        (o) =>
          o.staffMemberId === segment.staffMemberId &&
          o.occupiedStart < segment.occupiedEnd &&
          o.occupiedEnd > segment.occupiedStart,
      );
      if (clash) {
        throw new ConflictError(
          'The selected time slot is no longer available. Please choose a different time or staff member.',
        );
      }
    }
  }

  async execute(data: CreateAppointmentData): Promise<AppointmentEntity> {
    // ── 1. Validate branch, services, staff, shifts, hours, and derive segment timings ──
    const { timedResolvedSegments, scheduledEndAt } = await this.resolveAndValidateSegments(
      data.businessId,
      data.branchId,
      data.scheduledStartAt,
      data.bookingChannel,
      data.segments,
    );

    // ── 2. Validate customer exists and is active in the tenant ───────────
    if (!data.businessCustomerId && data.bookingChannel !== 'walk_in') {
      throw new ValidationError('Customer is required unless booking channel is walk_in', {
        businessCustomerId: 'Customer is required unless booking channel is walk_in',
      });
    }
    if (
      data.businessCustomerId &&
      !(await this.customerValidator.isCustomerInBusiness(data.businessId, data.businessCustomerId))
    ) {
      throw new ResourceNotFoundError('Active customer not found in this business');
    }

    // ── 3. Validate created-by business member (if provided) ──────────────
    if (data.createdByBusinessMemberId) {
      if (
        !(await this.businessMemberValidator.isBusinessMemberInBusiness(
          data.businessId,
          data.createdByBusinessMemberId,
        ))
      ) {
        throw new ForbiddenError('Business member does not belong to this business');
      }
    }

    const initialStatus = data.bookingChannel === 'marketplace' ? 'pending' : 'confirmed';

    // ── 4. Atomically reserve the slot + create the appointment ────────────
    return await this.appointmentRepository.reserve({
      businessId: data.businessId,
      branchId: data.branchId,
      businessCustomerId: data.businessCustomerId ?? null,
      scheduledStartAt: data.scheduledStartAt,
      scheduledEndAt,
      bookingChannel: data.bookingChannel,
      initialStatus,
      segments: timedResolvedSegments,
      createdByBusinessMemberId: data.createdByBusinessMemberId,
      createdByUserId: data.createdByUserId,
    });
  }

  private async resolveAndValidateSegments(
    businessId: string,
    branchId: string,
    scheduledStartAt: Date,
    bookingChannel: 'marketplace' | 'business_dashboard' | 'walk_in',
    segments: CreateAppointmentSegment[],
  ): Promise<{
    timedResolvedSegments: ResolvedAppointmentSegment[];
    scheduledEndAt: Date;
  }> {
    // ── 1. Validate branch belongs to the tenant ─────────────────────────
    if (!(await this.branchValidator.isBranchInBusiness(businessId, branchId))) {
      throw new ResourceNotFoundError('Branch not found in this business');
    }

    // ── 2. Batch-resolve immutable service and staff snapshots via domain query ports ──
    const serviceIds = Array.from(new Set(segments.map((s) => s.serviceId)));
    const serviceSnapshots = await this.serviceValidator.getServiceSnapshots(
      businessId,
      serviceIds,
    );
    const serviceMap = new Map(serviceSnapshots.map((s) => [s.id, s]));

    const staffRequests = segments.map((s) => ({
      staffMemberId: s.staffMemberId,
      serviceId: s.serviceId,
    }));
    const staffSnapshots = await this.staffValidator.getStaffBookingSnapshots(
      businessId,
      staffRequests,
    );
    const staffMap = new Map(
      staffSnapshots.map((st) => [`${st.staffMemberId}:${st.serviceId}`, st]),
    );

    const resolvedSegments: Array<
      Omit<
        ResolvedAppointmentSegment,
        'startsAt' | 'endsAt' | 'occupiedStart' | 'occupiedEnd' | 'sequence'
      >
    > = [];
    for (const segment of segments) {
      const svc = serviceMap.get(segment.serviceId);
      if (!svc?.isActive) {
        throw new ResourceNotFoundError(`Service ${segment.serviceId} not found in this business`);
      }

      const st = staffMap.get(`${segment.staffMemberId}:${segment.serviceId}`);
      if (!st?.isActive) {
        throw new ConflictError(
          `Staff member ${segment.staffMemberId} is not active in this business`,
        );
      }
      if (!st.isBookable) {
        throw new ConflictError(
          `Staff member ${segment.staffMemberId} cannot be booked for service ${segment.serviceId}`,
        );
      }

      const unitPrice = st.overridePrice ?? svc.defaultPrice;
      const durationMinutes =
        segment.overrideDurationMinutes ?? st.overrideDurationMinutes ?? svc.defaultDurationMinutes;

      resolvedSegments.push({
        serviceId: segment.serviceId,
        serviceName: svc.name,
        staffMemberId: segment.staffMemberId,
        staffDisplayName: st.displayName,
        unitPrice,
        durationMinutes,
        bufferBeforeMinutes: svc.bufferBeforeMinutes,
        bufferAfterMinutes: svc.bufferAfterMinutes,
        notes: segment.notes,
      });
    }

    // ── 3. Derive segment sequential timings & buffer-aware occupied intervals ──
    const timedSegments = computeTimedSegments(
      scheduledStartAt,
      resolvedSegments.map((s) => ({
        staffMemberId: s.staffMemberId,
        durationMinutes: s.durationMinutes,
        bufferBeforeMinutes: s.bufferBeforeMinutes,
        bufferAfterMinutes: s.bufferAfterMinutes,
      })),
    );

    const timedResolvedSegments: ResolvedAppointmentSegment[] = resolvedSegments.map((seg, i) => {
      const timing = timedSegments[i];
      if (!timing) {
        throw new Error('Internal invariant: timing mismatch during appointment creation.');
      }
      return {
        ...seg,
        startsAt: timing.startsAt,
        endsAt: timing.endsAt,
        occupiedStart: timing.occupiedStart,
        occupiedEnd: timing.occupiedEnd,
        sequence: timing.sequence,
      };
    });

    const scheduledEndAt = timedSegments[timedSegments.length - 1]?.endsAt ?? scheduledStartAt;

    // ── Invariant: Cannot schedule appointments in the past (Fresha standard) ──
    if (scheduledStartAt.getTime() < Date.now() - 5 * 60 * 1000) {
      throw new ConflictError('Cannot book appointment: the selected time has already passed.');
    }

    // ── Enforce branch hours, shifts, time-off, and branch bookability ──
    await this.availabilityGuard.assertBookable({
      businessId,
      branchId,
      bookingChannel,
      scheduledStartAt,
      scheduledEndAt,
      segments: timedResolvedSegments.map((s) => ({
        serviceId: s.serviceId,
        staffMemberId: s.staffMemberId,
        startsAt: s.startsAt,
        endsAt: s.endsAt,
      })),
    });

    return { timedResolvedSegments, scheduledEndAt };
  }
}
