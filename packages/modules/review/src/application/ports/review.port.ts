import type { ReviewEntity } from '../../domain/entities/review.entity.js';
import type { ReviewResponseEntity } from '../../domain/entities/review-response.entity.js';
export type ReplyView = Omit<ReviewResponseEntity, 'businessId' | 'businessMemberId' | 'reviewId'>;

export type NewReview = { authorUserId: string } & Pick<
  ReviewEntity,
  | 'businessId'
  | 'branchId'
  | 'appointmentId'
  | 'businessCustomerId'
  | 'rating'
  | 'title'
  | 'comment'
  | 'isAnonymous'
>;
export interface PublicBranchLookup {
  isBranchPubliclyBookable(businessId: string, branchId: string): Promise<boolean>;
}
export interface ReviewPage {
  businessId: string;
  branchId: string;
  limit: number;
  offset: number;
}
export interface CustomerDisplayNames {
  getPublicDisplayNamesByIds(
    businessId: string,
    customerIds: string[],
  ): Promise<Map<string, string>>;
}
export type PublicReviewRow = Pick<
  ReviewEntity,
  'id' | 'businessCustomerId' | 'rating' | 'title' | 'comment' | 'isAnonymous' | 'createdAt'
> & { response: ReplyView | null };
export interface IReviewRepository {
  listVisible(page: ReviewPage): Promise<PublicReviewRow[]>;
  create(input: NewReview): Promise<ReviewEntity>;
}
export interface ReviewProviders {
  appointmentQueryPort: {
    getAppointmentForReview(
      businessId: string,
      appointmentId: string,
    ): Promise<{
      id: string;
      businessId: string;
      branchId: string;
      businessCustomerId: string | null;
      status: string;
      completedAt: Date | null;
    } | null>;
  };
  customerQueryPort: CustomerDisplayNames & {
    getCustomerById(
      businessId: string,
      customerId: string,
    ): Promise<{ userId: string | null; status: string } | null>;
  };
  businessMembershipChecker: {
    isUserActiveMemberOfBusiness(businessId: string, userId: string): Promise<boolean>;
  };
}
