import { ResourceNotFoundError } from '@salon/shared';
import type { IStaffMediaPort } from '../ports/staff-media.port.js';
import type { IStaffRepository } from '../ports/staff-repository.port.js';

export interface RemoveStaffPortfolioItemResult {
  staffMemberId: string;
  mediaFileId: string;
  removed: true;
}

export class RemoveStaffPortfolioItemUseCase {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly staffMediaPort?: IStaffMediaPort,
  ) {}

  async execute(
    businessId: string,
    staffMemberId: string,
    mediaFileId: string,
  ): Promise<RemoveStaffPortfolioItemResult> {
    if (!this.staffMediaPort) {
      throw new Error(
        'Security/wiring misconfiguration: mediaPort is required for staff portfolio operations.',
      );
    }

    const staff = await this.staffRepository.findById(businessId, staffMemberId);
    if (!staff) {
      throw new ResourceNotFoundError('Staff member not found');
    }

    const removed = await this.staffRepository.removePortfolioItem(
      businessId,
      staffMemberId,
      mediaFileId,
    );

    if (!removed) {
      throw new ResourceNotFoundError('Portfolio item not found');
    }

    return {
      staffMemberId,
      mediaFileId,
      removed: true,
    };
  }
}
