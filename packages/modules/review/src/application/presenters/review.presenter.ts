import type { ReviewEntity } from '../../domain/entities/review.entity.js';
import type { PublicReviewRow, ReplyView } from '../ports/review.port.js';

export function presentResponse({
  id,
  body,
  responderType,
  responderName,
  visibility,
  createdAt,
  updatedAt,
}: ReplyView) {
  return {
    id,
    body,
    responderType,
    responderName,
    visibility,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  };
}

export function presentPublicReview(
  { id, rating, title, comment, isAnonymous, createdAt, response }: PublicReviewRow,
  authorName: string | null = null,
) {
  return {
    ...(response?.visibility === 'public' ? { response: presentResponse(response) } : {}),
    id,
    authorName: isAnonymous ? null : authorName,
    rating,
    title,
    comment,
    isAnonymous,
    createdAt: createdAt.toISOString(),
  };
}

export function presentReview(review: ReviewEntity) {
  const {
    id,
    businessId,
    branchId,
    appointmentId,
    rating,
    title,
    comment,
    isAnonymous,
    createdAt,
  } = review;
  return {
    id,
    businessId,
    branchId,
    appointmentId,
    rating,
    title,
    comment,
    isAnonymous,
    createdAt: createdAt.toISOString(),
  };
}
