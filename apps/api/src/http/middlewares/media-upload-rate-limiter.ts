import { TooManyRequestsError } from '@salon/shared';
import type { NextFunction, Request, Response } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

/**
 * Isolated rate limiter for authenticated media upload requests (`POST /businesses/:businessId/media`).
 * Keyed by authenticated `req.user.userId` (falling back to IPv6-safe client IP) so uploads are
 * protected against storage abuse without starving read traffic.
 */
export const mediaUploadRateLimiter = rateLimit({
  windowMs: 60_000,
  max: 30,
  keyGenerator: (req: Request) => req.user?.userId ?? ipKeyGenerator(req.ip ?? '127.0.0.1'),
  handler: (_req: Request, _res: Response, next: NextFunction) => {
    next(new TooManyRequestsError());
  },
  standardHeaders: true,
  legacyHeaders: false,
});
