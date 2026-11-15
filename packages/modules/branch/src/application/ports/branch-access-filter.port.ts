export interface BranchAccessViewer {
  memberId: string;
  roleId: string;
}

/**
 * Consumer port for resolving which branches of a business tenant an authenticated member may view.
 * Satisfied structurally by RBAC's `BranchAccessService` via Dependency Injection.
 */
export interface IBranchAccessFilterPort {
  resolveAllowedBranchIds(
    businessId: string,
    viewer: BranchAccessViewer,
  ): Promise<'ALL' | string[]>;
}
