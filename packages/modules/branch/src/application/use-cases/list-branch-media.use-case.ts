import { ResourceNotFoundError } from '@salon/shared';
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

/**
 * Lists ordered venue cover and gallery media for a branch, enforcing both branch
 * existence and caller branch-scoping rules.
 */
export class ListBranchMediaUseCase {
  constructor(
    private readonly branchRepository: IBranchRepository,
    private readonly branchAccessFilter: IBranchAccessFilterPort,
    private readonly mediaPort?: IBranchMediaPort,
  ) {}

  async execute(
    businessId: string,
    branchId: string,
    viewer: BranchAccessViewer,
  ): Promise<BranchMediaResponse[]> {
    if (!this.mediaPort) {
      throw new Error(
        'Security/wiring misconfiguration: mediaPort is required to list branch media.',
      );
    }

    const exists = await this.branchRepository.isBranchInBusiness(businessId, branchId);
    if (!exists) {
      throw new ResourceNotFoundError('Branch not found.');
    }

    await assertBranchAccess(this.branchAccessFilter, businessId, branchId, viewer);

    const rows = await this.branchRepository.listBranchMedia(businessId, branchId);
    if (rows.length === 0) {
      return [];
    }

    const assets = await this.mediaPort.getTenantMediaByIds(
      businessId,
      rows.map((row) => row.mediaFileId),
    );

    const items: BranchMediaResponse[] = [];
    for (const row of rows) {
      const asset = assets.get(row.mediaFileId);
      if (asset) {
        items.push(toBranchMediaResponse(row, asset));
      }
    }

    return items;
  }
}
