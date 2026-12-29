import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ICustomerProvisioningPort } from '../src/application/ports/customer-provisioning.port.js';
import { AppointmentBookingService } from '../src/application/services/appointment-booking.service.js';
import type { CreateAppointmentUseCase } from '../src/application/use-cases/create-appointment.use-case.js';
import type { GetAvailabilityUseCase } from '../src/application/use-cases/get-availability.use-case.js';

describe('AppointmentBookingService — Validation-First Execution (M-01 / DECISION-010)', () => {
  const mockCustomerUseCase = {
    execute: vi.fn(),
    deleteProvisionedOrphan: vi.fn(),
  } satisfies ICustomerProvisioningPort;

  const mockAvailabilityUseCase = {
    execute: vi.fn(),
  };

  const mockCreateAppointmentUseCase = {
    validatePreconditions: vi.fn(),
    execute: vi.fn(),
  };

  const mockAppointmentRepository = {
    listByClientUserId: vi.fn(),
  };

  let service: AppointmentBookingService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AppointmentBookingService(
      mockCustomerUseCase,
      mockAvailabilityUseCase as unknown as GetAvailabilityUseCase,
      mockCreateAppointmentUseCase as unknown as CreateAppointmentUseCase,
      mockAppointmentRepository,
    );
  });

  const validBookingRequest = {
    businessId: '11111111-1111-1111-1111-111111111111',
    branchId: '22222222-2222-2222-2222-222222222222',
    userId: '33333333-3333-3333-3333-333333333333',
    customerEmail: 'buyer@example.com',
    customerFirstName: 'Bob',
    customerLastName: 'Smith',
    customerPhoneNumber: '+15550001234',
    scheduledStartAt: '2030-10-15T10:00:00.000Z',
    segments: [
      {
        serviceId: '44444444-4444-4444-4444-444444444444',
        staffMemberId: '55555555-5555-5555-5555-555555555555',
        notes: 'Haircut',
      },
    ],
  };

  it('fails fast and NEVER provisions customer records when booking preconditions fail (M-01 Fail Fast)', async () => {
    mockCreateAppointmentUseCase.validatePreconditions.mockRejectedValue(
      new ResourceNotFoundError('Service not found in this business'),
    );

    await expect(service.reserveBooking(validBookingRequest)).rejects.toThrow(
      ResourceNotFoundError,
    );

    // CRITICAL SECURITY INVARIANT: customer use-case must never have been called!
    expect(mockCustomerUseCase.execute).not.toHaveBeenCalled();
    expect(mockCreateAppointmentUseCase.execute).not.toHaveBeenCalled();
  });

  it('provisions customer and executes booking when preconditions pass, stripping overrideDurationMinutes (M-02)', async () => {
    mockCreateAppointmentUseCase.validatePreconditions.mockResolvedValue(undefined);
    mockCustomerUseCase.execute.mockResolvedValue({
      customer: {
        id: 'customer-uuid-1',
        businessId: validBookingRequest.businessId,
        userId: validBookingRequest.userId,
        firstName: 'Bob',
      },
      created: true,
    });

    const now = new Date();
    mockCreateAppointmentUseCase.execute.mockResolvedValue({
      id: 'appointment-uuid-1',
      businessId: validBookingRequest.businessId,
      branchId: validBookingRequest.branchId,
      businessCustomerId: 'customer-uuid-1',
      status: 'pending',
      bookingChannel: 'marketplace',
      scheduledStartAt: now,
      scheduledEndAt: now,
      createdAt: now,
      updatedAt: now,
    });

    const result = await service.reserveBooking(validBookingRequest);

    // 1. validatePreconditions called first with stripped duration
    expect(mockCreateAppointmentUseCase.validatePreconditions).toHaveBeenCalledWith(
      expect.objectContaining({
        businessId: validBookingRequest.businessId,
        branchId: validBookingRequest.branchId,
        bookingChannel: 'marketplace',
        segments: [
          expect.objectContaining({
            serviceId: '44444444-4444-4444-4444-444444444444',
            overrideDurationMinutes: undefined,
          }),
        ],
      }),
    );

    // 2. customerUseCase executed next
    expect(mockCustomerUseCase.execute).toHaveBeenCalledWith({
      businessId: validBookingRequest.businessId,
      userId: validBookingRequest.userId,
      firstName: 'Bob',
      lastName: 'Smith',
      email: 'buyer@example.com',
      phoneNumber: '+15550001234',
    });

    // 3. createAppointmentUseCase executed with provisioned customer and stripped duration
    expect(mockCreateAppointmentUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        businessCustomerId: 'customer-uuid-1',
        bookingChannel: 'marketplace',
        segments: [
          expect.objectContaining({
            serviceId: '44444444-4444-4444-4444-444444444444',
            overrideDurationMinutes: undefined,
          }),
        ],
      }),
    );

    expect(result.id).toBe('appointment-uuid-1');
    expect(result.status).toBe('pending');
  });

  it('compensates by deleting the just-created customer when the atomic reservation fails (M-01 residual race)', async () => {
    mockCreateAppointmentUseCase.validatePreconditions.mockResolvedValue(undefined);
    // This request minted a brand-new customer row.
    mockCustomerUseCase.execute.mockResolvedValue({
      customer: { id: 'customer-uuid-1', businessId: validBookingRequest.businessId },
      created: true,
    });
    mockCustomerUseCase.deleteProvisionedOrphan.mockResolvedValue(true);
    // The reservation loses the GiST slot race -> ConflictError.
    mockCreateAppointmentUseCase.execute.mockRejectedValue(
      new ConflictError('The selected time slot is no longer available.'),
    );

    await expect(service.reserveBooking(validBookingRequest)).rejects.toThrow(ConflictError);

    // The orphan this request created must be removed so a failed booking leaves
    // zero CRM mutation.
    expect(mockCustomerUseCase.deleteProvisionedOrphan).toHaveBeenCalledWith(
      validBookingRequest.businessId,
      'customer-uuid-1',
    );
  });

  it('does NOT delete a pre-existing / claimed customer when the reservation fails (only compensates self-created rows)', async () => {
    mockCreateAppointmentUseCase.validatePreconditions.mockResolvedValue(undefined);
    // Profile already existed (found by userId / claimed walk-in / raced winner).
    mockCustomerUseCase.execute.mockResolvedValue({
      customer: { id: 'preexisting-uuid-1', businessId: validBookingRequest.businessId },
      created: false,
    });
    mockCreateAppointmentUseCase.execute.mockRejectedValue(
      new ConflictError('The selected time slot is no longer available.'),
    );

    await expect(service.reserveBooking(validBookingRequest)).rejects.toThrow(ConflictError);

    // Never delete a row this request did not mint.
    expect(mockCustomerUseCase.deleteProvisionedOrphan).not.toHaveBeenCalled();
  });
});
