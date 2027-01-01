import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import type { ServiceMediaPurpose } from '../../domain/entities/service-media.entity.js';
import type { IServiceMediaPort } from '../ports/service-media.port.js';
import type { IServiceRepository } from '../ports/service-repository.port.js';
import type { ResolvedServiceMediaItem } from '../presenters/service-media.presenter.js';

export const MAX_SERVICE_MEDIA_ITEMS = 10;

export interface AttachServiceMediaInput {
  mediaFileId: string;
  purpose?: ServiceMediaPurpose | undefined;
  sortOrder?: number | undefined;
  isPrimary?: boolean | undefined;
}

export class AttachServiceMediaUseCase {
  constructor(
    private readonly serviceRepository: IServiceRepository,
    private readonly serviceMediaPort?: IServiceMediaPort,
  ) {}

  async execute(
    businessId: string,
    serviceId: string,
    input: AttachServiceMediaInput,
  ): Promise<ResolvedServiceMediaItem> {
    if (!this.serviceMediaPort) {
      throw new Error(
        'Security/wiring misconfiguration: mediaPort is required for service media operations.',
      );
    }

    const service = await this.serviceRepository.findById(businessId, serviceId, {
      includeInactive: true,
    });
    if (!service) {
      throw new ResourceNotFoundError('Service not found');
    }

    const currentCount = await this.serviceRepository.countServiceMedia(businessId, serviceId);
    if (currentCount >= MAX_SERVICE_MEDIA_ITEMS) {
      throw new ConflictError(`A service can have at most ${MAX_SERVICE_MEDIA_ITEMS} media items.`);
    }

    const asset = await this.serviceMediaPort.assertTenantMediaAvailable(
      businessId,
      input.mediaFileId,
    );

    const attached = await this.serviceRepository.attachServiceMedia(businessId, serviceId, {
      mediaFileId: input.mediaFileId,
      purpose: input.purpose ?? 'gallery_image',
      sortOrder: input.sortOrder ?? 0,
      isPrimary: input.isPrimary ?? false,
    });

    return {
      ...attached,
      url: asset.url,
      mimeType: asset.mimeType,
      fileSizeBytes: asset.fileSizeBytes,
    };
  }
}
