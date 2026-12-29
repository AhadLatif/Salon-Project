import { ForbiddenError } from '@salon/shared';

export interface BranchAccessViewer {
  memberId: string;
  roleId: string;
}

/**
 * Resolves the branch scope of an authenticated business member.
 * Satisfied structurally by RBAC's `BranchAccessService` via Dependency Injection.
 */
export interface IBranchAccessFilterPort {
  resolveAllowedBranchIds(
    businessId: string,
    viewer: BranchAccessViewer,
  ): Promise<'ALL' | string[]>;
}
export async function assertBranchAccess(
  filter: IBranchAccessFilterPort,
  businessId: string,
  branchId: string,
  viewer: BranchAccessViewer,
): Promise<void> {
  const allowed = await filter.resolveAllowedBranchIds(businessId, viewer);
  if (allowed !== 'ALL' && !allowed.includes(branchId)) {
    throw new ForbiddenError('Access denied: You are not authorized to access this branch.');
  }
}
