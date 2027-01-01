import {
  getTenantContext,
  getUuidParam,
  respondOk,
  UnauthorizedError,
  validateBody,
  validateQuery,
} from '@salon/shared';
import type { Request, Response } from 'express';
import type {
  CreateReviewResponseUseCase,
  DeleteReviewResponseUseCase,
  EditReviewResponseUseCase,
  GetMyReviewResponseUseCase,
  ListSalonReviewsUseCase,
} from '../../application/use-cases/review-responses.use-case.js';
import {
  authorQuery,
  createReplySchema,
  editReplySchema,
  inboxQuery,
} from '../dtos/review-response.schema.js';

function replyScope(req: Request) {
  const { businessId, branchId, memberId, roleId } = getTenantContext(req);
  if (!branchId || !memberId || !roleId) throw new Error('Missing review response context');
  return { businessId, branchId, memberId, roleId, reviewId: getUuidParam(req, 'reviewId') };
}

export class ReviewResponseController {
  constructor(
    private readonly inbox: ListSalonReviewsUseCase,
    private readonly myResponse: GetMyReviewResponseUseCase,
    private readonly createReply: CreateReviewResponseUseCase,
    private readonly editReply: EditReviewResponseUseCase,
    private readonly deleteReply: DeleteReviewResponseUseCase,
  ) {}
  async list(req: Request, res: Response) {
    const { businessId, branchId, roleId } = getTenantContext(req);
    if (!roleId) throw new Error('Missing review inbox role context');
    const { limit, offset } = validateQuery(inboxQuery, req.query);
    const { items, hasMore } = await this.inbox.execute({
      businessId,
      branchId,
      roleId,
      limit,
      offset,
    });
    res.set('Cache-Control', 'private, no-store');
    respondOk(res, 200, items, { limit, offset, hasMore });
  }
  async mine(req: Request & { user?: { userId: string } }, res: Response) {
    if (!req.user?.userId) throw new UnauthorizedError();
    const { businessId } = validateQuery(authorQuery, req.query);
    const result = await this.myResponse.execute(
      businessId,
      getUuidParam(req, 'reviewId'),
      req.user.userId,
    );
    res.set('Cache-Control', 'private, no-store');
    respondOk(res, 200, result);
  }
  async create(req: Request, res: Response) {
    const response = await this.createReply.execute(
      replyScope(req),
      validateBody(createReplySchema, req.body),
    );
    respondOk(res, 201, { response });
  }
  async edit(req: Request, res: Response) {
    const response = await this.editReply.execute(
      replyScope(req),
      getUuidParam(req, 'responseId'),
      validateBody(editReplySchema, req.body),
    );
    respondOk(res, 200, { response });
  }
  async remove(req: Request, res: Response) {
    await this.deleteReply.execute(replyScope(req), getUuidParam(req, 'responseId'));
    respondOk(res, 200, null);
  }
}
