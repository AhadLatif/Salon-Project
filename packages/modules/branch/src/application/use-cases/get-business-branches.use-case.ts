import type { BranchEntity } from '../../domain/entities/branch.entity.js';
import type {
  BranchAccessViewer,
  IBranchAccessFilterPort,
} from '../ports/branch-access-filter.port.js';
import type { IBranchRepository } from '../ports/branch-repository.port.js';

/**
 * Lists all active branches for a salon business.
 * Filters results by the user's branch permissions so restricted staff members
 * only see locations they are authorized to work at or manage.
 */
export class GetBusinessBranchesUseCase {
  constructor(
    private readonly branchRepository: IBranchRepository,
    private readonly branchAccessFilter?: IBranchAccessFilterPort,
  ) {}

  async execute(businessId: string, viewer?: BranchAccessViewer): Promise<BranchEntity[]> {
    const branches = await this.branchRepository.findAllByBusinessId(businessId);

    if (!viewer || !this.branchAccessFilter) {
      return branches;
    }

    const allowedBranchIds = await this.branchAccessFilter.resolveAllowedBranchIds(
      businessId,
      viewer,
    );

    if (allowedBranchIds === 'ALL') {
      return branches;
    }

    if (allowedBranchIds.length === 0) {
      return [];
    }

    const branchById = new Map(branches.map((branch) => [branch.id, branch]));
    const scopedBranches: BranchEntity[] = [];

    for (const branchId of allowedBranchIds) {
      const branch = branchById.get(branchId);
      if (branch) {
        scopedBranches.push(branch);
      }
    }

    return scopedBranches;
  }
}
