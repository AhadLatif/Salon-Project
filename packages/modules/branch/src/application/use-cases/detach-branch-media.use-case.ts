import { ResourceNotFoundError } from '@salon/shared';
import {
  assertBranchAccess,
  type BranchAccessViewer,
  type IBranchAccessFilterPort,
} from '../ports/branch-access-filter.port.js';
import type { IBranchMediaPort } from '../ports/branch-media.port.js';
import type { IBranchRepository } from '../ports/branch-repository.port.js';

export interface DetachBranchMediaResult {
  branchId: string;
  mediaFileId: string;
  detached: true;
}

/**
 * Detaches a media asset from a branch gallery.
 * Enforces branch existence and caller branch access; throws 404 if the media
 * asset is not attached to the branch.
 */
export class DetachBranchMediaUseCase {
  constructor(
    private readonly branchRepository: IBranchRepository,
    private readonly branchAccessFilter: IBranchAccessFilterPort,
    private readonly mediaPort?: IBranchMediaPort,
  ) {}

  async execute(
    businessId: string,
    branchId: string,
    mediaFileId: string,
    viewer: BranchAccessViewer,
  ): Promise<DetachBranchMediaResult> {
    if (!this.mediaPort) {
      throw new Error(
        'Security/wiring misconfiguration: mediaPort is required to detach branch media.',
      );
    }

    const exists = await this.branchRepository.isBranchInBusiness(businessId, branchId);
    if (!exists) {
      throw new ResourceNotFoundError('Branch not found.');
    }

    await assertBranchAccess(this.branchAccessFilter, businessId, branchId, viewer);

    const detached = await this.branchRepository.detachBranchMedia(
      businessId,
      branchId,
      mediaFileId,
    );

    if (!detached) {
      throw new ResourceNotFoundError('Media file is not attached to this branch.');
    }

    return {
      branchId,
      mediaFileId,
      detached: true,
    };
  }
}
