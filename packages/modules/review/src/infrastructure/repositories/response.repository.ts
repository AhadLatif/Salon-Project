import { type Database, reviewResponses, reviews } from '@salon/database';
import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import { and, desc, eq, exists, or, sql } from 'drizzle-orm';
import type {
  InboxPage,
  ReplyInput,
  ReplyScope,
  ResponseRepositoryPort,
} from '../../application/ports/response.port.js';

export const replyFields = {
  id: reviewResponses.id,
  body: reviewResponses.body,
  responderType: reviewResponses.responderType,
  responderName: reviewResponses.responderName,
  visibility: reviewResponses.visibility,
  createdAt: reviewResponses.createdAt,
  updatedAt: reviewResponses.updatedAt,
};
export const reviewFields = {
  id: reviews.id,
  businessCustomerId: reviews.businessCustomerId,
  rating: reviews.rating,
  title: reviews.title,
  comment: reviews.comment,
  isAnonymous: reviews.isAnonymous,
  createdAt: reviews.createdAt,
};
export const matchingReply = and(
  eq(reviewResponses.businessId, reviews.businessId),
  eq(reviewResponses.reviewId, reviews.id),
);

function parentScope(scope: ReplyScope) {
  return and(
    eq(reviews.businessId, scope.businessId),
    eq(reviews.branchId, scope.branchId),
    eq(reviews.id, scope.reviewId),
  );
}

export class ResponseRepository implements ResponseRepositoryPort {
  constructor(private readonly db: Database) {}
  async listInbox({ businessId, branchId, includePrivate, limit, offset }: InboxPage) {
    const replyJoin = includePrivate
      ? matchingReply
      : and(matchingReply, eq(reviewResponses.visibility, 'public'));
    return this.db
      .select({
        ...reviewFields,
        branchId: reviews.branchId,
        isHidden: reviews.isHidden,
        response: replyFields,
      })
      .from(reviews)
      .leftJoin(reviewResponses, replyJoin)
      .where(
        and(
          eq(reviews.businessId, businessId),
          branchId ? eq(reviews.branchId, branchId) : undefined,
        ),
      )
      .orderBy(desc(reviews.createdAt), desc(reviews.id))
      .limit(limit + 1)
      .offset(offset);
  }
  async findForAuthor(businessId: string, reviewId: string, userId: string) {
    const [row] = await this.db
      .select({ isHidden: reviews.isHidden, response: replyFields })
      .from(reviews)
      .innerJoin(reviewResponses, matchingReply)
      .where(
        and(
          eq(reviews.businessId, businessId),
          eq(reviews.id, reviewId),
          eq(reviews.authorUserId, userId),
          or(eq(reviews.isHidden, false), eq(reviewResponses.visibility, 'private')),
        ),
      );
    return row ?? null;
  }
  async findParent(scope: ReplyScope) {
    const [row] = await this.db
      .select({ authorUserId: reviews.authorUserId })
      .from(reviews)
      .where(parentScope(scope));
    return row ?? null;
  }
  async create(scope: ReplyScope, input: ReplyInput, responderName: string | null) {
    const [row] = await this.db
      .insert(reviewResponses)
      .values({
        businessId: scope.businessId,
        reviewId: scope.reviewId,
        businessMemberId: scope.memberId,
        body: input.body,
        visibility: input.visibility,
        responderType: input.responderType,
        responderName,
      })
      .onConflictDoNothing({ target: reviewResponses.reviewId })
      .returning(replyFields);
    if (!row) throw new ConflictError('Review already has a response');
    return row;
  }
  private responseScope(scope: ReplyScope, responseId: string) {
    return and(
      eq(reviewResponses.businessId, scope.businessId),
      eq(reviewResponses.reviewId, scope.reviewId),
      eq(reviewResponses.id, responseId),
      exists(this.db.select({ id: reviews.id }).from(reviews).where(parentScope(scope))),
    );
  }
  async findResponse(scope: ReplyScope, responseId: string) {
    const [row] = await this.db
      .select({
        businessMemberId: reviewResponses.businessMemberId,
        responderType: reviewResponses.responderType,
        updatedAt: reviewResponses.updatedAt,
      })
      .from(reviewResponses)
      .where(this.responseScope(scope, responseId));
    return row ?? null;
  }
  async update(
    scope: ReplyScope,
    responseId: string,
    expectedUpdatedAt: Date,
    changes: Partial<Pick<ReplyInput, 'body' | 'visibility'>>,
  ) {
    // Compare at the API timestamp precision and advance even for writes in the same millisecond.
    const [row] = await this.db
      .update(reviewResponses)
      .set({
        ...changes,
        updatedAt: sql`greatest(clock_timestamp(), ${reviewResponses.updatedAt} + interval '1 millisecond')`,
      })
      .where(
        and(
          this.responseScope(scope, responseId),
          sql`date_trunc('milliseconds', ${reviewResponses.updatedAt}) = ${expectedUpdatedAt.toISOString()}::timestamptz`,
        ),
      )
      .returning(replyFields);
    if (!row) throw new ConflictError('Response has changed');
    return row;
  }
  async remove(scope: ReplyScope, responseId: string) {
    const [row] = await this.db
      .delete(reviewResponses)
      .where(this.responseScope(scope, responseId))
      .returning({ id: reviewResponses.id });
    if (!row) throw new ResourceNotFoundError('Response not found');
  }
}
