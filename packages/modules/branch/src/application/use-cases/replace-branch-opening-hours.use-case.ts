import { ResourceNotFoundError } from '@salon/shared';
import type { BranchEntity, OpeningHourProps } from '../../domain/entities/branch.entity.js';
import {
  assertBranchAccess,
  type BranchAccessViewer,
  type IBranchAccessFilterPort,
} from '../ports/branch-access-filter.port.js';
import type { IBranchRepository } from '../ports/branch-repository.port.js';

export class ReplaceBranchOpeningHoursUseCase {
  constructor(
    private readonly branchRepository: IBranchRepository,
    private readonly branchAccessFilter: IBranchAccessFilterPort,
  ) {}

  async execute(
    businessId: string,
    branchId: string,
    hours: Omit<OpeningHourProps, 'id' | 'businessId' | 'branchId'>[],
    viewer: BranchAccessViewer,
  ): Promise<BranchEntity> {
    await assertBranchAccess(this.branchAccessFilter, businessId, branchId, viewer);
    const updatedBranch = await this.branchRepository.replaceOpeningHours(
      businessId,
      branchId,
      hours,
    );

    if (!updatedBranch) {
      throw new ResourceNotFoundError('Branch not found.');
    }

    return updatedBranch;
  }
}
