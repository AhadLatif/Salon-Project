import { ResourceNotFoundError } from '@salon/shared';
import type { IServiceMediaPort } from '../ports/service-media.port.js';
import type { IServiceRepository } from '../ports/service-repository.port.js';

export interface DetachServiceMediaResult {
  serviceId: string;
  mediaFileId: string;
  removed: true;
}

export class DetachServiceMediaUseCase {
  constructor(
    private readonly serviceRepository: IServiceRepository,
    private readonly serviceMediaPort?: IServiceMediaPort,
  ) {}

  async execute(
    businessId: string,
    serviceId: string,
    mediaFileId: string,
  ): Promise<DetachServiceMediaResult> {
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

    const detached = await this.serviceRepository.detachServiceMedia(
      businessId,
      serviceId,
      mediaFileId,
    );
    if (!detached) {
      throw new ResourceNotFoundError('Service media item not found');
    }

    return {
      serviceId,
      mediaFileId,
      removed: true,
    };
  }
}
