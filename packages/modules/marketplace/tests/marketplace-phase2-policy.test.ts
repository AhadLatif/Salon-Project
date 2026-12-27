import { ResourceNotFoundError, ValidationError } from '@salon/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPublicAppointmentSchema } from '../src/api/dtos/create-public-appointment.schema.js';
import type { IAppointmentBookingPort } from '../src/application/ports/marketplace-booking-port.js';
import type { IMarketplaceQueryService } from '../src/application/ports/marketplace-query.port.js';
import { CreatePublicAppointmentUseCase } from '../src/application/use-cases/create-public-appointment.use-case.js';
import { GetAvailabilityUseCase } from '../src/application/use-cases/get-availability.use-case.js';

describe('Marketplace Phase 2 Policy & Abuse Controls (M-03, M-04)', () => {
  const businessId = '11111111-1111-4111-8111-111111111111';
  const branchId = '22222222-2222-4222-8222-222222222222';
  const serviceId = '33333333-3333-4333-8333-333333333333';
  const staffMemberId = '44444444-4444-4444-8444-444444444444';
  const userId = '55555555-5555-4555-8555-555555555555';

  let mockQueryService: IMarketplaceQueryService;
  let mockBookingPort: IAppointmentBookingPort;

  beforeEach(() => {
    mockQueryService = {
      getBusinessProfileBySlug: vi.fn(),
      listBusinesses: vi.fn(),
      search: vi.fn(),
      isBranchPubliclyBookable: vi.fn().mockResolvedValue(true),
    };
    mockBookingPort = {
      getAvailableSlots: vi.fn().mockResolvedValue([]),
      reserveBooking: vi.fn(),
    };
  });

  function isoOffset(msOffset: number): string {
    return new Date(Date.now() + msOffset).toISOString();
  }

  describe('M-03: Public business & branch visibility on availability and booking', () => {
    it('throws ResourceNotFoundError and skips slot query when branch is unpublished or suspended', async () => {
      vi.mocked(mockQueryService.isBranchPubliclyBookable).mockResolvedValue(false);
      const useCase = new GetAvailabilityUseCase(mockQueryService, mockBookingPort);

      await expect(
        useCase.execute({
          businessId,
          serviceId,
          branchId,
          date: '2030-12-04',
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      expect(mockBookingPort.getAvailableSlots).not.toHaveBeenCalled();
    });

    it('returns slots when branch is active and published', async () => {
      const expectedSlots = [
        {
          staffMemberId,
          startsAt: '2030-12-04T10:00:00.000Z',
          endsAt: '2030-12-04T11:00:00.000Z',
        },
      ];
      vi.mocked(mockBookingPort.getAvailableSlots).mockResolvedValue(expectedSlots);
      const useCase = new GetAvailabilityUseCase(mockQueryService, mockBookingPort);

      const slots = await useCase.execute({
        businessId,
        serviceId,
        branchId,
        date: '2030-12-04',
      });

      expect(slots).toEqual(expectedSlots);
      expect(mockQueryService.isBranchPubliclyBookable).toHaveBeenCalledWith(businessId, branchId);
    });

    it('throws ResourceNotFoundError on booking when branch is unpublished or suspended', async () => {
      vi.mocked(mockQueryService.isBranchPubliclyBookable).mockResolvedValue(false);
      const useCase = new CreatePublicAppointmentUseCase(mockQueryService, mockBookingPort);

      await expect(
        useCase.execute({
          businessId,
          branchId,
          userId,
          customerEmail: 'buyer@example.com',
          customerFirstName: 'Alice',
          scheduledStartAt: isoOffset(24 * 60 * 60 * 1000),
          segments: [{ serviceId, staffMemberId }],
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      expect(mockBookingPort.reserveBooking).not.toHaveBeenCalled();
    });
  });

  describe('M-04: Segment limits, date horizon bounds, and open pending cap', () => {
    it('rejects booking payloads with more than 5 segments and accepts up to 5 segments', () => {
      const fiveSegments = Array.from({ length: 5 }, () => ({
        serviceId,
        staffMemberId,
      }));
      const sixSegments = Array.from({ length: 6 }, () => ({
        serviceId,
        staffMemberId,
      }));

      const okResult = createPublicAppointmentSchema.safeParse({
        businessId,
        branchId,
        customerFirstName: 'Alice',
        scheduledStartAt: isoOffset(24 * 60 * 60 * 1000),
        segments: fiveSegments,
      });
      const tooManyResult = createPublicAppointmentSchema.safeParse({
        businessId,
        branchId,
        customerFirstName: 'Alice',
        scheduledStartAt: isoOffset(24 * 60 * 60 * 1000),
        segments: sixSegments,
      });

      expect(okResult.success).toBe(true);
      expect(tooManyResult.success).toBe(false);
    });

    it('rejects appointments less than 15 minutes in advance with ValidationError', async () => {
      const useCase = new CreatePublicAppointmentUseCase(mockQueryService, mockBookingPort);

      await expect(
        useCase.execute({
          businessId,
          branchId,
          userId,
          customerEmail: 'buyer@example.com',
          customerFirstName: 'Alice',
          scheduledStartAt: isoOffset(5 * 60 * 1000),
          segments: [{ serviceId, staffMemberId }],
        }),
      ).rejects.toThrow(ValidationError);

      expect(mockQueryService.isBranchPubliclyBookable).not.toHaveBeenCalled();
      expect(mockBookingPort.reserveBooking).not.toHaveBeenCalled();
    });

    it('rejects appointments more than 60 days in advance with ValidationError', async () => {
      const useCase = new CreatePublicAppointmentUseCase(mockQueryService, mockBookingPort);

      await expect(
        useCase.execute({
          businessId,
          branchId,
          userId,
          customerEmail: 'buyer@example.com',
          customerFirstName: 'Alice',
          scheduledStartAt: isoOffset(61 * 24 * 60 * 60 * 1000),
          segments: [{ serviceId, staffMemberId }],
        }),
      ).rejects.toThrow(ValidationError);

      expect(mockQueryService.isBranchPubliclyBookable).not.toHaveBeenCalled();
      expect(mockBookingPort.reserveBooking).not.toHaveBeenCalled();
    });

    it('reserves booking when within window, publicly bookable, and availability permits it', async () => {
      const reserved = {
        id: '66666666-6666-4666-8666-666666666666',
        businessId,
        branchId,
        businessCustomerId: '77777777-7777-4777-8777-777777777777',
        status: 'pending',
        bookingChannel: 'marketplace',
        scheduledStartAt: isoOffset(24 * 60 * 60 * 1000),
        scheduledEndAt: isoOffset(25 * 60 * 60 * 1000),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      vi.mocked(mockBookingPort.reserveBooking).mockResolvedValue(reserved);
      const useCase = new CreatePublicAppointmentUseCase(mockQueryService, mockBookingPort);

      const result = await useCase.execute({
        businessId,
        branchId,
        userId,
        customerEmail: 'buyer@example.com',
        customerFirstName: 'Alice',
        scheduledStartAt: reserved.scheduledStartAt,
        segments: [{ serviceId, staffMemberId }],
      });

      expect(result).toEqual(reserved);
      expect(mockBookingPort.reserveBooking).toHaveBeenCalledTimes(1);
    });
  });
});
