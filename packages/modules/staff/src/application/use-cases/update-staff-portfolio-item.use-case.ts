import { ResourceNotFoundError } from '@salon/shared';
import type { IServiceValidator } from '../ports/service-validator.port.js';
import type { IStaffMediaPort } from '../ports/staff-media.port.js';
import type { IStaffRepository } from '../ports/staff-repository.port.js';
import type { ResolvedStaffPortfolioItem } from '../presenters/staff-portfolio.presenter.js';

export interface UpdateStaffPortfolioItemInput {
  serviceId?: string | null | undefined;
  caption?: string | null | undefined;
  displayOrder?: number | undefined;
}

export class UpdateStaffPortfolioItemUseCase {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly serviceValidator: IServiceValidator,
    private readonly staffMediaPort?: IStaffMediaPort,
  ) {}

  async execute(
    businessId: string,
    staffMemberId: string,
    mediaFileId: string,
    input: UpdateStaffPortfolioItemInput,
  ): Promise<ResolvedStaffPortfolioItem> {
    if (!this.staffMediaPort) {
      throw new Error(
        'Security/wiring misconfiguration: mediaPort is required for staff portfolio operations.',
      );
    }

    const staff = await this.staffRepository.findById(businessId, staffMemberId);
    if (!staff) {
      throw new ResourceNotFoundError('Staff member not found');
    }

    if (input.serviceId !== undefined && input.serviceId !== null) {
      const validService = await this.serviceValidator.isServiceInBusiness(
        businessId,
        input.serviceId,
      );
      if (!validService) {
        throw new ResourceNotFoundError('Service not found');
      }
    }

    const normalizedCaption =
      input.caption === undefined ? undefined : input.caption ? input.caption.trim() || null : null;

    const updated = await this.staffRepository.updatePortfolioItem(
      businessId,
      staffMemberId,
      mediaFileId,
      {
        serviceId: input.serviceId,
        caption: normalizedCaption,
        displayOrder: input.displayOrder,
      },
    );

    if (!updated) {
      throw new ResourceNotFoundError('Portfolio item not found');
    }

    const mediaMap = await this.staffMediaPort.getTenantMediaByIds(businessId, [
      updated.mediaFileId,
    ]);
    const asset = mediaMap.get(updated.mediaFileId);

    return {
      ...updated,
      url: asset?.url ?? null,
      mimeType: asset?.mimeType ?? null,
      fileSizeBytes: asset?.fileSizeBytes ?? null,
    };
  }
}
