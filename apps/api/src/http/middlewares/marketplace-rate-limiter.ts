import { config } from '@salon/config';
import { TooManyRequestsError } from '@salon/shared';
import type { NextFunction, Request, Response } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

export const marketplaceRateLimiter = rateLimit({
  windowMs: config.marketplace.rateLimit.windowMs,
  max: config.marketplace.rateLimit.max,

  // This function runs when someone exceeds the limit
  handler: (_req: Request, _res: Response, next: NextFunction) => {
    // We throw our standard AppError so it goes through our global error handler
    // rather than express-rate-limit's default plain-text response.
    next(new TooManyRequestsError());
  },

  // standardHeaders sends the RateLimit-* headers to the client so they know when to retry
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Isolated rate limiter for mutating marketplace booking attempts (`POST /public/appointments`).
 * Keyed by authenticated `req.user.userId` (falling back to IPv6-safe client IP) with a tighter
 * cap so discovery traffic cannot exhaust booking capacity and vice versa (M-10).
 */
export const marketplaceBookingRateLimiter = rateLimit({
  windowMs: config.marketplace.rateLimit.windowMs,
  max: 10,
  keyGenerator: (req: Request) => req.user?.userId ?? ipKeyGenerator(req.ip ?? '127.0.0.1'),
  handler: (_req: Request, _res: Response, next: NextFunction) => {
    next(new TooManyRequestsError());
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const marketplacePlaceIpRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: 12,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new TooManyRequestsError()),
});
