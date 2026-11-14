import type { IRbacRepository } from '../ports/rbac-repository.port.js';
import type { IStaffBranchAccessValidator } from '../ports/staff-branch-access-validator.port.js';

export interface BranchAccessViewer {
  memberId: string;
  roleId: string;
}

export interface IBranchAccessService {
  resolveAllowedBranchIds(
    businessId: string,
    viewer: BranchAccessViewer,
  ): Promise<'ALL' | string[]>;
}

/**
 * Resolves branch-level data visibility for an authenticated business member.
 *
 * Keeps branch discovery (`GET /branches`) aligned with the exact same invariant enforced by
 * `createRequireBranchContextMiddleware`:
 * - System Owners (`isOwner === true`) have unrestricted visibility (`'ALL'`).
 * - Non-owner members delegate to `IStaffBranchAccessValidator.getAccessibleBranchIdsForMember`
 *   (returning `'ALL'` when active with no explicit restrictions, an ordered `branchId[]` with
 *   `isPrimary` first when restricted, or `[]` when no active staff profile exists).
 */
export class BranchAccessService implements IBranchAccessService {
  constructor(
    private readonly rbacRepository: IRbacRepository,
    private readonly staffBranchValidator: IStaffBranchAccessValidator,
  ) {}

  async resolveAllowedBranchIds(
    businessId: string,
    viewer: BranchAccessViewer,
  ): Promise<'ALL' | string[]> {
    const isOwner = await this.rbacRepository.isOwner(viewer.roleId, businessId);
    if (isOwner) {
      return 'ALL';
    }

    return await this.staffBranchValidator.getAccessibleBranchIdsForMember(
      businessId,
      viewer.memberId,
    );
  }
}
