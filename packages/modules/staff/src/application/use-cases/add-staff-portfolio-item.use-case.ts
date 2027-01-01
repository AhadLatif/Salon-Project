import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import type { IServiceValidator } from '../ports/service-validator.port.js';
import type { IStaffMediaPort } from '../ports/staff-media.port.js';
import type { IStaffRepository } from '../ports/staff-repository.port.js';
import type { ResolvedStaffPortfolioItem } from '../presenters/staff-portfolio.presenter.js';

export const MAX_STAFF_PORTFOLIO_ITEMS = 30;

export interface AddStaffPortfolioItemInput {
  mediaFileId: string;
  serviceId?: string | null | undefined;
  caption?: string | null | undefined;
  displayOrder?: number | undefined;
}

export class AddStaffPortfolioItemUseCase {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly serviceValidator: IServiceValidator,
    private readonly staffMediaPort?: IStaffMediaPort,
  ) {}

  async execute(
    businessId: string,
    staffMemberId: string,
    input: AddStaffPortfolioItemInput,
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

    const currentCount = await this.staffRepository.countPortfolio(businessId, staffMemberId);
    if (currentCount >= MAX_STAFF_PORTFOLIO_ITEMS) {
      throw new ConflictError(
        `A staff member can have at most ${MAX_STAFF_PORTFOLIO_ITEMS} portfolio items.`,
      );
    }

    const asset = await this.staffMediaPort.assertTenantMediaAvailable(
      businessId,
      input.mediaFileId,
    );

    const normalizedServiceId = input.serviceId ?? null;
    if (normalizedServiceId !== null) {
      const validService = await this.serviceValidator.isServiceInBusiness(
        businessId,
        normalizedServiceId,
      );
      if (!validService) {
        throw new ResourceNotFoundError('Service not found');
      }
    }

    const normalizedCaption = input.caption ? input.caption.trim() || null : null;

    const item = await this.staffRepository.addPortfolioItem(businessId, staffMemberId, {
      mediaFileId: input.mediaFileId,
      serviceId: normalizedServiceId,
      caption: normalizedCaption,
      displayOrder: input.displayOrder ?? 0,
    });

    return {
      ...item,
      url: asset.url,
      mimeType: asset.mimeType,
      fileSizeBytes: asset.fileSizeBytes,
    };
  }
}
