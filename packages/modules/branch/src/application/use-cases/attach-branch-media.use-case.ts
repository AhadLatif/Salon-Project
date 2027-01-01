import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import type { BranchMediaPurpose } from '../../domain/entities/branch-media.entity.js';
import {
  assertBranchAccess,
  type BranchAccessViewer,
  type IBranchAccessFilterPort,
} from '../ports/branch-access-filter.port.js';
import type { IBranchMediaPort } from '../ports/branch-media.port.js';
import type { IBranchRepository } from '../ports/branch-repository.port.js';
import {
  type BranchMediaResponse,
  toBranchMediaResponse,
} from '../presenters/branch-media.presenter.js';

export const MAX_BRANCH_MEDIA_ITEMS = 20;

export interface AttachBranchMediaInput {
  mediaFileId: string;
  purpose?: BranchMediaPurpose | undefined;
  sortOrder?: number | undefined;
  isPrimary?: boolean | undefined;
}

/**
 * Attaches an available tenant media asset to a branch's cover/gallery collection.
 * Enforces branch existence, caller branch-scoping, the 20-item gallery cap, and
 * tenant ownership of the media asset.
 */
export class AttachBranchMediaUseCase {
  constructor(
    private readonly branchRepository: IBranchRepository,
    private readonly branchAccessFilter: IBranchAccessFilterPort,
    private readonly mediaPort?: IBranchMediaPort,
  ) {}

  async execute(
    businessId: string,
    branchId: string,
    input: AttachBranchMediaInput,
    viewer: BranchAccessViewer,
  ): Promise<BranchMediaResponse> {
    if (!this.mediaPort) {
      throw new Error(
        'Security/wiring misconfiguration: mediaPort is required to attach branch media.',
      );
    }

    const exists = await this.branchRepository.isBranchInBusiness(businessId, branchId);
    if (!exists) {
      throw new ResourceNotFoundError('Branch not found.');
    }

    await assertBranchAccess(this.branchAccessFilter, businessId, branchId, viewer);

    const currentCount = await this.branchRepository.countBranchMedia(businessId, branchId);
    if (currentCount >= MAX_BRANCH_MEDIA_ITEMS) {
      throw new ConflictError('A branch can have at most 20 media items.');
    }

    const asset = await this.mediaPort.assertTenantMediaAvailable(businessId, input.mediaFileId);

    const attached = await this.branchRepository.attachBranchMedia(businessId, branchId, {
      mediaFileId: asset.id,
      purpose: input.purpose ?? 'gallery_image',
      sortOrder: input.sortOrder ?? currentCount,
      isPrimary: input.isPrimary ?? false,
    });

    return toBranchMediaResponse(attached, asset);
  }
}
