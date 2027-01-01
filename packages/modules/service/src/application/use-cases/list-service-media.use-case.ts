import { ResourceNotFoundError } from '@salon/shared';
import type { IServiceMediaPort } from '../ports/service-media.port.js';
import type { IServiceRepository } from '../ports/service-repository.port.js';
import type { ResolvedServiceMediaItem } from '../presenters/service-media.presenter.js';

export class ListServiceMediaUseCase {
  constructor(
    private readonly serviceRepository: IServiceRepository,
    private readonly serviceMediaPort?: IServiceMediaPort,
  ) {}

  async execute(businessId: string, serviceId: string): Promise<ResolvedServiceMediaItem[]> {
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

    const items = await this.serviceRepository.listServiceMedia(businessId, serviceId);
    if (items.length === 0) {
      return [];
    }

    const mediaMap = await this.serviceMediaPort.getTenantMediaByIds(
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
