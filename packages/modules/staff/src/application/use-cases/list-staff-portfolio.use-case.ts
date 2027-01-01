import { ResourceNotFoundError } from '@salon/shared';
import type { IStaffMediaPort } from '../ports/staff-media.port.js';
import type { IStaffRepository } from '../ports/staff-repository.port.js';
import type { ResolvedStaffPortfolioItem } from '../presenters/staff-portfolio.presenter.js';

export class ListStaffPortfolioUseCase {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly staffMediaPort?: IStaffMediaPort,
  ) {}

  async execute(businessId: string, staffMemberId: string): Promise<ResolvedStaffPortfolioItem[]> {
    if (!this.staffMediaPort) {
      throw new Error(
        'Security/wiring misconfiguration: mediaPort is required for staff portfolio operations.',
      );
    }

    const staff = await this.staffRepository.findById(businessId, staffMemberId);
    if (!staff) {
      throw new ResourceNotFoundError('Staff member not found');
    }

    const items = await this.staffRepository.listPortfolio(businessId, staffMemberId);
    if (items.length === 0) {
      return [];
    }

    const mediaMap = await this.staffMediaPort.getTenantMediaByIds(
      businessId,
      items.map((item) => item.mediaFileId),
    );

    return items.map((item) => {
      const asset = mediaMap.get(item.mediaFileId);
      return {
        ...item,
        url: asset?.url ?? null,
        mimeType: asset?.mimeType ?? null,
        fileSizeBytes: asset?.fileSizeBytes ?? null,
      };
    });
  }
}
