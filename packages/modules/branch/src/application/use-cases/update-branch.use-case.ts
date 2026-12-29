import { ResourceNotFoundError } from '@salon/shared';
import type { BranchEntity } from '../../domain/entities/branch.entity.js';
import {
  assertBranchAccess,
  type BranchAccessViewer,
  type IBranchAccessFilterPort,
} from '../ports/branch-access-filter.port.js';
import type { IBranchRepository, UpdateBranchData } from '../ports/branch-repository.port.js';

export class UpdateBranchUseCase {
  constructor(
    private readonly branchRepository: IBranchRepository,
    private readonly branchAccessFilter: IBranchAccessFilterPort,
  ) {}

  async execute(
    businessId: string,
    branchId: string,
    data: UpdateBranchData,
    viewer: BranchAccessViewer,
  ): Promise<BranchEntity> {
    await assertBranchAccess(this.branchAccessFilter, businessId, branchId, viewer);

    const updatedBranch = await this.branchRepository.update(businessId, branchId, data);

    if (!updatedBranch) {
      throw new ResourceNotFoundError('Branch not found.');
    }

    return updatedBranch;
  }
}
