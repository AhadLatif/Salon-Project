import { ConflictError, ForbiddenError, ResourceNotFoundError } from '@salon/shared';
import type {
  InboxQuery,
  ReplyInput,
  ReplyScope,
  ResponseRepositoryPort,
  ReviewAccessPort,
  StaffNames,
} from '../ports/response.port.js';
import type { CustomerDisplayNames } from '../ports/review.port.js';
import { presentPublicReview, presentResponse } from '../presenters/review.presenter.js';

async function assertCanMutateReply(
  access: ReviewAccessPort,
  scope: ReplyScope,
  current: { businessMemberId: string; responderType: ReplyInput['responderType'] },
  action: 'edit' | 'delete',
) {
  if (current.responderType === 'team_member' && current.businessMemberId !== scope.memberId) {
    const isOwner = await access.isOwner(scope.businessId, scope.roleId);
    if (!isOwner) {
      throw new ForbiddenError(`Only the responding team member or owner can ${action} this reply`);
    }
  }
}

export class ListSalonReviewsUseCase {
  constructor(
    private readonly repository: ResponseRepositoryPort,
    private readonly access: ReviewAccessPort,
    private readonly customerNames: CustomerDisplayNames,
  ) {}
  async execute(page: InboxQuery) {
    const includePrivate = await this.access.hasPermission(
      page.businessId,
      page.roleId,
      'review.respond',
    );
    const rows = await this.repository.listInbox({
      businessId: page.businessId,
      branchId: page.branchId,
      includePrivate,
      limit: page.limit,
      offset: page.offset,
    });
    const visible = rows.slice(0, page.limit);
    const namedCustomerIds = visible
      .filter((row) => !row.isAnonymous)
      .map((row) => row.businessCustomerId);
    const names =
      namedCustomerIds.length > 0
        ? await this.customerNames.getPublicDisplayNamesByIds(page.businessId, namedCustomerIds)
        : new Map<string, string>();
    return {
      items: visible.map((row) => ({
        ...presentPublicReview(
          row,
          row.isAnonymous ? null : (names.get(row.businessCustomerId) ?? null),
        ),
        response:
          row.response && (includePrivate || row.response.visibility === 'public')
            ? presentResponse(row.response)
            : null,
        branchId: row.branchId,
        isHidden: row.isHidden,
      })),
      hasMore: rows.length > page.limit,
    };
  }
}

export class GetMyReviewResponseUseCase {
  constructor(private readonly repository: ResponseRepositoryPort) {}
  async execute(businessId: string, reviewId: string, userId: string) {
    const row = await this.repository.findForAuthor(businessId, reviewId, userId);
    if (!row) throw new ResourceNotFoundError('Response not found');
    return { reviewHidden: row.isHidden, response: presentResponse(row.response) };
  }
}

export class CreateReviewResponseUseCase {
  constructor(
    private readonly repository: ResponseRepositoryPort,
    private readonly staff: StaffNames,
  ) {}
  async execute(scope: ReplyScope, input: ReplyInput) {
    const parent = await this.repository.findParent(scope);
    if (!parent) throw new ResourceNotFoundError('Review not found');
    if (input.visibility === 'private' && !parent.authorUserId)
      throw new ConflictError('Review author unavailable');
    let responderName: string | null = null;
    if (input.responderType === 'team_member') {
      responderName = await this.staff.getActiveMemberDisplayName(scope.businessId, scope.memberId);
      if (!responderName)
        throw new ForbiddenError('An active staff profile is required to reply as yourself');
    }
    return presentResponse(await this.repository.create(scope, input, responderName));
  }
}

export class EditReviewResponseUseCase {
  constructor(
    private readonly repository: ResponseRepositoryPort,
    private readonly access: ReviewAccessPort,
  ) {}
  async execute(
    scope: ReplyScope,
    responseId: string,
    input: {
      expectedUpdatedAt: string;
      body?: string | undefined;
      visibility?: ReplyInput['visibility'] | undefined;
    },
  ) {
    const current = await this.repository.findResponse(scope, responseId);
    if (!current) throw new ResourceNotFoundError('Response not found');
    await assertCanMutateReply(this.access, scope, current, 'edit');
    const expected = new Date(input.expectedUpdatedAt);
    if (current.updatedAt.getTime() !== expected.getTime())
      throw new ConflictError('Response has changed');
    if (input.visibility === 'private' && !(await this.repository.findParent(scope))?.authorUserId)
      throw new ConflictError('Review author unavailable');
    return presentResponse(
      await this.repository.update(scope, responseId, expected, {
        ...(input.body !== undefined ? { body: input.body } : {}),
        ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
      }),
    );
  }
}

export class DeleteReviewResponseUseCase {
  constructor(
    private readonly repository: ResponseRepositoryPort,
    private readonly access: ReviewAccessPort,
  ) {}
  async execute(scope: ReplyScope, responseId: string) {
    const current = await this.repository.findResponse(scope, responseId);
    if (!current) throw new ResourceNotFoundError('Response not found');
    await assertCanMutateReply(this.access, scope, current, 'delete');
    await this.repository.remove(scope, responseId);
  }
}
