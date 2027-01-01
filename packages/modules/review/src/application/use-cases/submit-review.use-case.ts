import { ConflictError, ForbiddenError, ResourceNotFoundError } from '@salon/shared';
import { ownsVisit, withinReviewWindow } from '../../domain/policies/review-eligibility.policy.js';
import type { IReviewRepository, ReviewProviders } from '../ports/review.port.js';
import { presentReview } from '../presenters/review.presenter.js';

interface SubmitReviewInput {
  businessId: string;
  appointmentId: string;
  rating: number;
  title?: string | undefined;
  comment?: string | undefined;
  isAnonymous?: boolean | undefined;
}

export class SubmitReviewUseCase {
  constructor(
    private readonly providers: ReviewProviders,
    private readonly repository: IReviewRepository,
  ) {}
  async execute(userId: string, input: SubmitReviewInput) {
    const { appointmentQueryPort, customerQueryPort, businessMembershipChecker } = this.providers;
    const visit = await appointmentQueryPort.getAppointmentForReview(
      input.businessId,
      input.appointmentId,
    );
    // Ownership must be established before we disclose status or eligibility.
    if (!visit?.businessCustomerId) throw new ResourceNotFoundError('Appointment not found');
    const customer = await customerQueryPort.getCustomerById(
      visit.businessId,
      visit.businessCustomerId,
    );
    if (!ownsVisit(customer, userId)) throw new ResourceNotFoundError('Appointment not found');
    if (visit.status !== 'completed')
      throw new ConflictError('Only completed appointments can be reviewed');
    if (!withinReviewWindow(visit.completedAt, new Date()))
      throw new ConflictError('Review must be submitted within 30 days of completion');
    if (await businessMembershipChecker.isUserActiveMemberOfBusiness(visit.businessId, userId))
      throw new ForbiddenError('Members cannot review their own business');
    const review = await this.repository.create({
      businessId: visit.businessId,
      branchId: visit.branchId,
      appointmentId: visit.id,
      businessCustomerId: visit.businessCustomerId,
      authorUserId: userId,
      rating: input.rating,
      title: input.title?.trim() || null,
      comment: input.comment?.trim() || null,
      isAnonymous: input.isAnonymous ?? false,
    });
    return presentReview(review);
  }
}
