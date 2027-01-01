import { ResourceNotFoundError } from '@salon/shared';
import type {
  CustomerDisplayNames,
  IReviewRepository,
  PublicBranchLookup,
  ReviewPage,
} from '../ports/review.port.js';
import { presentPublicReview } from '../presenters/review.presenter.js';

export class ListPublicReviewsUseCase {
  constructor(
    private readonly branches: PublicBranchLookup,
    private readonly repository: IReviewRepository,
    private readonly customerNames: CustomerDisplayNames,
  ) {}
  async execute(page: ReviewPage) {
    if (!(await this.branches.isBranchPubliclyBookable(page.businessId, page.branchId))) {
      throw new ResourceNotFoundError('Branch not found');
    }
    const rows = await this.repository.listVisible(page);
    const visible = rows.slice(0, page.limit);
    const namedCustomerIds = visible
      .filter((row) => !row.isAnonymous)
      .map((row) => row.businessCustomerId);
    const names =
      namedCustomerIds.length > 0
        ? await this.customerNames.getPublicDisplayNamesByIds(page.businessId, namedCustomerIds)
        : new Map<string, string>();
    return {
      items: visible.map((row) =>
        presentPublicReview(
          row,
          row.isAnonymous ? null : (names.get(row.businessCustomerId) ?? null),
        ),
      ),
      hasMore: rows.length > page.limit,
    };
  }
}
