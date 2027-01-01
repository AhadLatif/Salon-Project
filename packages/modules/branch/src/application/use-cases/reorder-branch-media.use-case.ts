import { ResourceNotFoundError, ValidationError } from '@salon/shared';
import {
  assertBranchAccess,
  type BranchAccessViewer,
  type IBranchAccessFilterPort,
} from '../ports/branch-access-filter.port.js';
import type { IBranchMediaPort } from '../ports/branch-media.port.js';
import type { IBranchRepository, ReorderBranchMediaItem } from '../ports/branch-repository.port.js';
import {
  type BranchMediaResponse,
  toBranchMediaResponse,
} from '../presenters/branch-media.presenter.js';

/**
 * Reorders a branch's attached media items and optionally updates primary cover
 * designation or purpose atomically.
 */
export class ReorderBranchMediaUseCase {
  constructor(
    private readonly branchRepository: IBranchRepository,
    private readonly branchAccessFilter: IBranchAccessFilterPort,
    private readonly mediaPort?: IBranchMediaPort,
  ) {}

  async execute(
    businessId: string,
    branchId: string,
    items: ReorderBranchMediaItem[],
    viewer: BranchAccessViewer,
  ): Promise<BranchMediaResponse[]> {
    if (!this.mediaPort) {
      throw new Error(
        'Security/wiring misconfiguration: mediaPort is required to reorder branch media.',
      );
    }

    const exists = await this.branchRepository.isBranchInBusiness(businessId, branchId);
    if (!exists) {
      throw new ResourceNotFoundError('Branch not found.');
    }

    await assertBranchAccess(this.branchAccessFilter, businessId, branchId, viewer);

    if (items.length === 0) {
      throw new ValidationError('At least one media item is required to reorder.');
    }

    const seenIds = new Set<string>();
    let primaryCount = 0;

    for (const item of items) {
      if (seenIds.has(item.mediaFileId)) {
        throw new ValidationError('Duplicate mediaFileId entries are not allowed when reordering.');
      }
      seenIds.add(item.mediaFileId);

      if (!Number.isInteger(item.sortOrder) || item.sortOrder < 0) {
        throw new ValidationError('sortOrder must be a non-negative integer.');
      }

      if (item.isPrimary) {
        primaryCount += 1;
      }
    }

    if (primaryCount > 1) {
      throw new ValidationError('At most one branch media item may be marked as primary.');
    }

    const existingRows = await this.branchRepository.listBranchMedia(businessId, branchId);
    const existingIds = new Set(existingRows.map((row) => row.mediaFileId));
    for (const item of items) {
      if (!existingIds.has(item.mediaFileId)) {
        throw new ResourceNotFoundError('One or more media files are not attached to this branch.');
      }
    }

    const reordered = await this.branchRepository.reorderBranchMedia(businessId, branchId, items);
    if (reordered.length === 0) {
      return [];
    }

    const assets = await this.mediaPort.getTenantMediaByIds(
      businessId,
      reordered.map((row) => row.mediaFileId),
    );

    const resolved: BranchMediaResponse[] = [];
    for (const row of reordered) {
      const asset = assets.get(row.mediaFileId);
      if (asset) {
        resolved.push(toBranchMediaResponse(row, asset));
      }
    }

    return resolved;
  }
}
