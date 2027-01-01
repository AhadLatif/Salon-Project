import { type Database, reviewResponses, reviews } from '@salon/database';
import { ConflictError } from '@salon/shared';
import { and, desc, eq } from 'drizzle-orm';
import type {
  IReviewRepository,
  NewReview,
  ReviewPage,
} from '../../application/ports/review.port.js';
import type { ReviewEntity } from '../../domain/entities/review.entity.js';
import { matchingReply, replyFields, reviewFields } from './response.repository.js';
export class ReviewRepository implements IReviewRepository {
  constructor(private readonly db: Database) {}
  async listVisible({ businessId, branchId, limit, offset }: ReviewPage) {
    return this.db
      .select({
        ...reviewFields,
        response: replyFields,
      })
      .from(reviews)
      .leftJoin(reviewResponses, and(matchingReply, eq(reviewResponses.visibility, 'public')))
      .where(
        and(
          eq(reviews.businessId, businessId),
          eq(reviews.branchId, branchId),
          eq(reviews.isHidden, false),
        ),
      )
      .orderBy(desc(reviews.createdAt), desc(reviews.id))
      .limit(limit + 1)
      .offset(offset);
  }

  async create(input: NewReview): Promise<ReviewEntity> {
    // Target only uq_reviews_appointment so unrelated integrity errors propagate.
    const [row] = await this.db
      .insert(reviews)
      .values(input)
      .onConflictDoNothing({ target: reviews.appointmentId })
      .returning();
    if (!row) throw new ConflictError('Appointment already reviewed');
    return {
      id: row.id,
      businessId: row.businessId,
      branchId: row.branchId,
      appointmentId: row.appointmentId,
      businessCustomerId: row.businessCustomerId,
      authorUserId: row.authorUserId,
      rating: row.rating,
      title: row.title,
      comment: row.comment,
      isAnonymous: row.isAnonymous,
      isHidden: row.isHidden,
      moderatedAt: row.moderatedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
