import type { ReviewResponseEntity } from '../../domain/entities/review-response.entity.js';
import type { PublicReviewRow, ReplyView } from './review.port.js';

export interface StaffNames {
  getActiveMemberDisplayName(businessId: string, memberId: string): Promise<string | null>;
}
export interface ReviewAccessPort {
  hasPermission(businessId: string, roleId: string, permissionCode: string): Promise<boolean>;
  isOwner(businessId: string, roleId: string): Promise<boolean>;
}
export interface ReplyScope {
  businessId: string;
  branchId: string;
  reviewId: string;
  memberId: string;
  roleId: string;
}
export type ReplyInput = Pick<ReviewResponseEntity, 'body' | 'visibility' | 'responderType'>;

export interface InboxPage {
  businessId: string;
  branchId?: string | undefined;
  includePrivate: boolean;
  limit: number;
  offset: number;
}
export interface InboxQuery {
  businessId: string;
  branchId?: string | undefined;
  roleId: string;
  limit: number;
  offset: number;
}
export interface ResponseRepositoryPort {
  listInbox(
    page: InboxPage,
  ): Promise<(PublicReviewRow & { branchId: string; isHidden: boolean })[]>;
  findForAuthor(
    businessId: string,
    reviewId: string,
    userId: string,
  ): Promise<{ isHidden: boolean; response: ReplyView } | null>;
  findParent(scope: ReplyScope): Promise<{ authorUserId: string | null } | null>;
  create(scope: ReplyScope, input: ReplyInput, responderName: string | null): Promise<ReplyView>;
  findResponse(
    scope: ReplyScope,
    responseId: string,
  ): Promise<{
    businessMemberId: string;
    responderType: ReplyInput['responderType'];
    updatedAt: Date;
  } | null>;
  update(
    scope: ReplyScope,
    responseId: string,
    expectedUpdatedAt: Date,
    changes: Partial<Pick<ReplyInput, 'body' | 'visibility'>>,
  ): Promise<ReplyView>;
  remove(scope: ReplyScope, responseId: string): Promise<void>;
}
