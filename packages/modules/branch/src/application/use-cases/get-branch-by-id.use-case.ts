import { ForbiddenError, ResourceNotFoundError } from '@salon/shared';
import type { BranchEntity } from '../../domain/entities/branch.entity.js';
import type {
  BranchAccessViewer,
  IBranchAccessFilterPort,
} from '../ports/branch-access-filter.port.js';
import type { IBranchRepository } from '../ports/branch-repository.port.js';

/**
 * Loads a single branch and its opening hours.
 * Enforces branch-scoping permissions so staff members restricted to specific locations
 * cannot inspect branch profiles they are not assigned to.
 */
export class GetBranchByIdUseCase {
  constructor(
    private readonly branchRepository: IBranchRepository,
    private readonly branchAccessFilter?: IBranchAccessFilterPort,
  ) {}

  async execute(
    businessId: string,
    branchId: string,
    viewer?: BranchAccessViewer,
  ): Promise<BranchEntity> {
    const branch = await this.branchRepository.findById(businessId, branchId);

    if (!branch) {
      throw new ResourceNotFoundError('Branch not found.');
    }

    if (viewer && this.branchAccessFilter) {
      const allowedBranchIds = await this.branchAccessFilter.resolveAllowedBranchIds(
        businessId,
        viewer,
      );

      if (allowedBranchIds !== 'ALL' && !allowedBranchIds.includes(branch.id)) {
        throw new ForbiddenError('Access denied: You are not authorized to access this branch.');
      }
    }

    return branch;
  }
}
