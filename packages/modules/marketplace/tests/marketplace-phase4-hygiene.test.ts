import type { Database } from '@salon/database';
import { TooManyRequestsError } from '@salon/shared';
import type { Request, RequestHandler, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { MarketplaceController } from '../src/api/controllers/marketplace.controller.js';
import { businessListQuerySchema } from '../src/api/dtos/public-business.schema.js';
import type { IAppointmentBookingPort } from '../src/application/ports/marketplace-booking-port.js';
import type { CreatePublicAppointmentUseCase } from '../src/application/use-cases/create-public-appointment.use-case.js';
import type { GetAvailabilityUseCase } from '../src/application/use-cases/get-availability.use-case.js';
import type {
  GetBusinessListUseCase,
  GetBusinessProfileUseCase,
  SearchMarketplaceUseCase,
} from '../src/application/use-cases/index.js';
import { createMarketplaceModule } from '../src/index.js';

describe('Marketplace Phase 4 Hygiene & Rate Limiter Partitioning (M-10, LOW)', () => {
  describe('LOW: Pagination offset hard cap & /ping identity privacy', () => {
    it('accepts offset up to 10000 and rejects offset > 10000', () => {
      expect(businessListQuerySchema.safeParse({ limit: 20, offset: 10000 }).success).toBe(true);
      const rejected = businessListQuerySchema.safeParse({ limit: 20, offset: 10001 });
      expect(rejected.success).toBe(false);
    });

    it('never echoes internal userId in /ping responses even when authenticated', () => {
      const controller = new MarketplaceController(
        {} as GetBusinessProfileUseCase,
        {} as GetBusinessListUseCase,
        {} as SearchMarketplaceUseCase,
        {} as GetAvailabilityUseCase,
        {} as CreatePublicAppointmentUseCase,
      );

      let capturedBody: unknown;
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn((body: unknown) => {
          capturedBody = body;
          return res;
        }),
      } as unknown as Response;

      const authenticatedReq = {
        user: {
          userId: '11111111-1111-4111-8111-111111111111',
          email: 'user@example.com',
        },
      } as unknown as Request;

      controller.ping(authenticatedReq, res);

      expect(capturedBody).toEqual({
        success: true,
        data: { message: 'Pong! Welcome back logged-in user' },
        error: null,
        meta: {},
      });
    });
  });

  describe('M-10: Discovery vs Booking Rate Limiter Partitioning', () => {
    it('applies discoveryRateLimiter only to read routes and bookingRateLimiter after authMiddleware on POST /public/appointments', async () => {
      const callOrder: string[] = [];

      const discoveryRateLimiter: RequestHandler = (_req, _res, next) => {
        callOrder.push('discoveryLimiter');
        next();
      };

      const bookingRateLimiter: RequestHandler = (_req, _res, next) => {
        callOrder.push('bookingLimiter');
        next(new TooManyRequestsError());
      };

      const authMiddleware: RequestHandler = (req, _res, next) => {
        callOrder.push('authMiddleware');
        req.user = {
          userId: '11111111-1111-4111-8111-111111111111',
          email: 'buyer@example.com',
        };
        next();
      };

      const optionalAuth: RequestHandler = (_req, _res, next) => {
        callOrder.push('optionalAuth');
        next();
      };

      const { marketplaceRouter } = createMarketplaceModule({
        authMiddleware,
        optionalAuth,
        discoveryRateLimiter,
        bookingRateLimiter,
        appointmentBookingPort: {
          getAvailableSlots: vi.fn(),
          reserveBooking: vi.fn(),
        } as unknown as IAppointmentBookingPort,
        database: {} as Database,
      });

      // 1. Dispatch GET /ping -> should invoke discoveryLimiter then optionalAuth, NOT bookingLimiter
      await new Promise<void>((resolve) => {
        const req = {
          method: 'GET',
          url: '/ping',
          originalUrl: '/ping',
          headers: {},
        } as unknown as Request;
        const res = {
          status: vi.fn().mockReturnThis(),
          json: vi.fn(() => {
            resolve();
            return res;
          }),
        } as unknown as Response;
        marketplaceRouter(req, res, () => resolve());
      });

      expect(callOrder).toEqual(['discoveryLimiter', 'optionalAuth']);

      // 2. Dispatch POST /public/appointments -> should invoke authMiddleware then bookingLimiter, NOT discoveryLimiter
      callOrder.length = 0;
      const bookingErr = await new Promise<unknown>((resolve) => {
        const req = {
          method: 'POST',
          url: '/public/appointments',
          originalUrl: '/public/appointments',
          headers: {},
        } as unknown as Request;
        const res = {} as Response;
        marketplaceRouter(req, res, (err) => resolve(err));
      });

      expect(callOrder).toEqual(['authMiddleware', 'bookingLimiter']);
      expect(bookingErr).toBeInstanceOf(TooManyRequestsError);
    });
  });
});
