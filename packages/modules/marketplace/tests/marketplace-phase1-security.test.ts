import type { Database } from '@salon/database';
import { UnauthorizedError, ValidationError } from '@salon/shared';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { MarketplaceController } from '../src/api/controllers/marketplace.controller.js';
import { createPublicAppointmentSchema } from '../src/api/dtos/create-public-appointment.schema.js';
import type { IAppointmentBookingPort } from '../src/application/ports/marketplace-booking-port.js';
import type { CreatePublicAppointmentUseCase } from '../src/application/use-cases/create-public-appointment.use-case.js';
import type { GetAvailabilityUseCase } from '../src/application/use-cases/get-availability.use-case.js';
import type {
  GetBusinessListUseCase,
  GetBusinessProfileUseCase,
  SearchMarketplaceUseCase,
} from '../src/application/use-cases/index.js';
import { createMarketplaceModule } from '../src/index.js';

describe('Marketplace Phase 1 Security & Boundary Validation (M-02, M-05, M-08)', () => {
  const validBusinessId = '11111111-1111-4111-8111-111111111111';
  const validBranchId = '22222222-2222-4222-8222-222222222222';
  const validServiceId = '33333333-3333-4333-8333-333333333333';
  const validStaffId = '44444444-4444-4444-8444-444444444444';

  function buildControllerMocks() {
    const getBusinessProfileUseCase = {
      execute: vi.fn(),
    } as unknown as GetBusinessProfileUseCase;
    const getBusinessListUseCase = {
      execute: vi.fn(),
    } as unknown as GetBusinessListUseCase;
    const searchMarketplaceUseCase = {
      execute: vi.fn(),
    } as unknown as SearchMarketplaceUseCase;
    const getAvailabilityUseCase = {
      execute: vi.fn(),
    } as unknown as GetAvailabilityUseCase;
    const createPublicAppointmentUseCase = {
      execute: vi.fn(),
    } as unknown as CreatePublicAppointmentUseCase;

    const controller = new MarketplaceController(
      getBusinessProfileUseCase,
      getBusinessListUseCase,
      searchMarketplaceUseCase,
      getAvailabilityUseCase,
      createPublicAppointmentUseCase,
    );

    return {
      controller,
      getBusinessProfileUseCase,
      getAvailabilityUseCase,
    };
  }

  describe('M-02: Public segment duration override rejection', () => {
    it('rejects overrideDurationMinutes supplied by a public caller', () => {
      const result = createPublicAppointmentSchema.safeParse({
        businessId: validBusinessId,
        branchId: validBranchId,
        customerFirstName: 'Alice',
        scheduledStartAt: '2030-12-04T10:00:00.000Z',
        segments: [
          {
            serviceId: validServiceId,
            staffMemberId: validStaffId,
            overrideDurationMinutes: 1,
          },
        ],
      });

      expect(result.success).toBe(false);
    });

    it('accepts valid booking payload without overrideDurationMinutes', () => {
      const result = createPublicAppointmentSchema.safeParse({
        businessId: validBusinessId,
        branchId: validBranchId,
        customerFirstName: 'Alice',
        scheduledStartAt: '2030-12-04T10:00:00.000Z',
        segments: [
          {
            serviceId: validServiceId,
            staffMemberId: validStaffId,
            notes: 'Trim only',
          },
        ],
      });

      expect(result.success).toBe(true);
    });
  });

  describe('M-05: Path parameter validation before DB execution', () => {
    it('forwards ValidationError and skips use case on malformed availability UUID params', async () => {
      const { controller, getAvailabilityUseCase } = buildControllerMocks();
      const next = vi.fn<NextFunction>();
      const req = {
        params: { businessId: 'not-a-uuid', serviceId: '123' },
        query: { branchId: validBranchId, date: '2030-12-04' },
      } as unknown as Request;
      const res = {} as Response;

      await controller.getAvailability(req, res, next);

      expect(getAvailabilityUseCase.execute).not.toHaveBeenCalled();
      expect(next).toHaveBeenCalledTimes(1);
      const err = next.mock.calls[0]?.[0];
      expect(err).toBeInstanceOf(ValidationError);
      expect((err as ValidationError).details).toMatchObject({
        businessId: expect.any(String),
        serviceId: expect.any(String),
      });
    });

    it('forwards ValidationError and skips use case on malformed business slug', async () => {
      const { controller, getBusinessProfileUseCase } = buildControllerMocks();
      const next = vi.fn<NextFunction>();
      const req = {
        params: { slug: 'Invalid_Slug!' },
      } as unknown as Request;
      const res = {} as Response;

      await controller.getBusinessBySlug(req, res, next);

      expect(getBusinessProfileUseCase.execute).not.toHaveBeenCalled();
      expect(next).toHaveBeenCalledTimes(1);
      expect(next.mock.calls[0]?.[0]).toBeInstanceOf(ValidationError);
    });
  });

  describe('M-08: Fail-closed strict auth wiring on POST /public/appointments', () => {
    it('throws on initialization if authMiddleware is missing', () => {
      expect(() =>
        createMarketplaceModule({
          authMiddleware: undefined as unknown as RequestHandler,
          optionalAuth: (_req, _res, next) => next(),
          appointmentBookingPort: {} as IAppointmentBookingPort,
          database: {} as Database,
        }),
      ).toThrow(/Security misconfiguration/i);
    });

    it('routes POST /public/appointments through authMiddleware instead of optionalAuth', async () => {
      const strictCalls: string[] = [];
      const optionalCalls: string[] = [];

      const authMiddleware: RequestHandler = (_req, _res, next) => {
        strictCalls.push('called');
        next(new UnauthorizedError('Authentication token expired', 'TOKEN_EXPIRED'));
      };
      const optionalAuth: RequestHandler = (_req, _res, next) => {
        optionalCalls.push('called');
        next();
      };

      const { marketplaceRouter } = createMarketplaceModule({
        authMiddleware,
        optionalAuth,
        appointmentBookingPort: {
          getAvailableSlots: vi.fn(),
          reserveBooking: vi.fn(),
        },
        database: {} as Database,
      });

      const err = await new Promise<unknown>((resolve) => {
        const req = {
          method: 'POST',
          url: '/public/appointments',
          originalUrl: '/public/appointments',
          headers: {},
        } as unknown as Request;
        const res = {} as Response;
        marketplaceRouter(req, res, (caught) => resolve(caught));
      });

      expect(strictCalls).toHaveLength(1);
      expect(optionalCalls).toHaveLength(0);
      expect(err).toBeInstanceOf(UnauthorizedError);
      expect((err as UnauthorizedError).code).toBe('TOKEN_EXPIRED');
    });
  });
});
