import { TooManyRequestsError } from '@salon/shared';
import rateLimit from 'express-rate-limit';

// Mounted after authentication. Share a user's budget across their businesses.
export const addressSuggestionsRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  keyGenerator: (req) => req.user?.userId ?? 'unknown',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new TooManyRequestsError()),
});
