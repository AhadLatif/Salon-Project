import type { Database } from '@salon/database';
import { type RequestHandler, Router } from 'express';
import { ReviewController } from './api/controllers/review.controller.js';
import { ReviewResponseController } from './api/controllers/review-response.controller.js';
import type { ReviewAccessPort, StaffNames } from './application/ports/response.port.js';
import type { PublicBranchLookup, ReviewProviders } from './application/ports/review.port.js';
import { ListPublicReviewsUseCase } from './application/use-cases/list-public-reviews.use-case.js';
import {
  CreateReviewResponseUseCase,
  DeleteReviewResponseUseCase,
  EditReviewResponseUseCase,
  GetMyReviewResponseUseCase,
  ListSalonReviewsUseCase,
} from './application/use-cases/review-responses.use-case.js';
import { SubmitReviewUseCase } from './application/use-cases/submit-review.use-case.js';
import { ResponseRepository } from './infrastructure/repositories/response.repository.js';
import { ReviewRepository } from './infrastructure/repositories/review.repository.js';

export { reviewOpenApiRegistry } from './api/docs/review.openapi.js';

interface ReviewDependencies extends ReviewProviders {
  database: Database;
  staffNames: StaffNames;
  reviewAccess: ReviewAccessPort;
  tenantMiddleware: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
  requireBranchContext: (options?: { optionalForOwner?: boolean }) => RequestHandler;
  publicBranches: PublicBranchLookup;
  discoveryRateLimiter: RequestHandler;
  optionalAuth: RequestHandler;
  authMiddleware: RequestHandler;
}
export function createReviewModule({
  database,
  authMiddleware,
  publicBranches,
  discoveryRateLimiter,
  optionalAuth,
  staffNames,
  reviewAccess,
  tenantMiddleware,
  requirePermission,
  requireBranchContext,
  ...providers
}: ReviewDependencies): {
  reviewRouter: Router;
  publicReviewRouter: Router;
  salonReviewRouter: Router;
} {
  // Fail-closed security boundary: never mount review routes without required security/ingress middleware.
  if (!authMiddleware) {
    throw new Error('Security misconfiguration: authMiddleware is required for review routes');
  }
  if (!tenantMiddleware) {
    throw new Error(
      'Security misconfiguration: tenantMiddleware is required for salon review routes',
    );
  }
  if (!requirePermission) {
    throw new Error(
      'Security misconfiguration: requirePermission is required for salon review routes',
    );
  }
  if (!requireBranchContext) {
    throw new Error(
      'Security misconfiguration: requireBranchContext is required for salon review routes',
    );
  }
  if (!optionalAuth) {
    throw new Error('Security misconfiguration: optionalAuth is required for public review routes');
  }
  if (!discoveryRateLimiter) {
    throw new Error(
      'Security misconfiguration: discoveryRateLimiter is required for public review routes',
    );
  }
  if (!reviewAccess) {
    throw new Error('Security misconfiguration: reviewAccess is required for salon review routes');
  }

  const repository = new ReviewRepository(database);
  const submitReview = new SubmitReviewUseCase(providers, repository);
  const listPublicReviews = new ListPublicReviewsUseCase(
    publicBranches,
    repository,
    providers.customerQueryPort,
  );
  const controller = new ReviewController(submitReview, listPublicReviews);
  const publicReviewRouter = Router();
  publicReviewRouter.get(
    '/businesses/:businessId/branches/:branchId/reviews',
    discoveryRateLimiter,
    optionalAuth,
    controller.list.bind(controller),
  );
  const reviewRouter = Router();
  reviewRouter.post('/', authMiddleware, controller.submit.bind(controller));
  const responses = new ResponseRepository(database);
  const replies = new ReviewResponseController(
    new ListSalonReviewsUseCase(responses, reviewAccess, providers.customerQueryPort),
    new GetMyReviewResponseUseCase(responses),
    new CreateReviewResponseUseCase(responses, staffNames),
    new EditReviewResponseUseCase(responses, reviewAccess),
    new DeleteReviewResponseUseCase(responses, reviewAccess),
  );
  reviewRouter.get('/:reviewId/response', authMiddleware, replies.mine.bind(replies));
  const salonReviewRouter = Router({ mergeParams: true });
  salonReviewRouter.use(authMiddleware, tenantMiddleware);
  salonReviewRouter.get(
    '/',
    requirePermission('review.read'),
    requireBranchContext({ optionalForOwner: true }),
    replies.list.bind(replies),
  );
  const write = [requirePermission('review.respond'), requireBranchContext()];
  salonReviewRouter.post('/:reviewId/responses', ...write, replies.create.bind(replies));
  salonReviewRouter.patch('/:reviewId/responses/:responseId', ...write, replies.edit.bind(replies));
  salonReviewRouter.delete(
    '/:reviewId/responses/:responseId',
    ...write,
    replies.remove.bind(replies),
  );
  return { reviewRouter, publicReviewRouter, salonReviewRouter };
}
