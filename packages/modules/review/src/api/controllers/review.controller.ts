import {
  respondOk,
  UnauthorizedError,
  validateBody,
  validateParams,
  validateQuery,
} from '@salon/shared';
import type { Request, Response } from 'express';
import type { ListPublicReviewsUseCase } from '../../application/use-cases/list-public-reviews.use-case.js';
import type { SubmitReviewUseCase } from '../../application/use-cases/submit-review.use-case.js';
import { reviewBranchParams, reviewPageQuery } from '../dtos/list-public-reviews.schema.js';
import { submitReviewSchema } from '../dtos/submit-review.schema.js';
export class ReviewController {
  constructor(
    private readonly submitReview: SubmitReviewUseCase,
    private readonly listPublicReviews: ListPublicReviewsUseCase,
  ) {}

  async list(req: Request, res: Response) {
    const branch = validateParams(reviewBranchParams, req.params);
    const page = validateQuery(reviewPageQuery, req.query);
    const { items, hasMore } = await this.listPublicReviews.execute({ ...branch, ...page });
    respondOk(res, 200, items, { ...page, hasMore });
  }

  async submit(req: Request & { user?: { userId: string } }, res: Response) {
    if (!req.user?.userId) throw new UnauthorizedError('Authentication required');
    const input = validateBody(submitReviewSchema, req.body);
    const review = await this.submitReview.execute(req.user.userId, input);
    respondOk(res, 201, { review });
  }
}
