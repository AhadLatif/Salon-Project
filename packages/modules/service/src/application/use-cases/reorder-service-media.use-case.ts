import { ResourceNotFoundError, ValidationError } from '@salon/shared';
import type { ServiceMediaPurpose } from '../../domain/entities/service-media.entity.js';
import type { IServiceMediaPort } from '../ports/service-media.port.js';
import type { IServiceRepository } from '../ports/service-repository.port.js';
import type { ResolvedServiceMediaItem } from '../presenters/service-media.presenter.js';

export interface ReorderServiceMediaItemInput {
  mediaFileId: string;
  purpose?: ServiceMediaPurpose | undefined;
  sortOrder: number;
  isPrimary: boolean;
}

export class ReorderServiceMediaUseCase {
  constructor(
    private readonly serviceRepository: IServiceRepository,
    private readonly serviceMediaPort?: IServiceMediaPort,
  ) {}

  async execute(
    businessId: string,
    serviceId: string,
    items: ReorderServiceMediaItemInput[],
  ): Promise<ResolvedServiceMediaItem[]> {
    if (!this.serviceMediaPort) {
      throw new Error(
        'Security/wiring misconfiguration: mediaPort is required for service media operations.',
      );
    }

    if (items.length === 0) {
      throw new ValidationError('At least one media item is required to reorder.', {
        items: 'At least one media item is required.',
      });
    }

    const seenIds = new Set<string>();
    let primaryCount = 0;

    for (const item of items) {
      if (seenIds.has(item.mediaFileId)) {
        throw new ValidationError('Duplicate mediaFileId in reorder payload.', {
          items: 'Each mediaFileId must appear at most once.',
        });
      }
      seenIds.add(item.mediaFileId);

      if (item.sortOrder < 0 || !Number.isInteger(item.sortOrder)) {
        throw new ValidationError('Invalid sortOrder value.', {
          items: 'sortOrder must be a non-negative integer.',
        });
      }

      if (item.isPrimary) {
        primaryCount += 1;
      }
    }

    if (primaryCount > 1) {
      throw new ValidationError('At most one service media item can be marked as primary.', {
        items: 'At most one item may have isPrimary set to true.',
      });
    }

    const service = await this.serviceRepository.findById(businessId, serviceId, {
      includeInactive: true,
    });
    if (!service) {
      throw new ResourceNotFoundError('Service not found');
    }

    const existing = await this.serviceRepository.listServiceMedia(businessId, serviceId);
    const attachedIds = new Set(existing.map((entry) => entry.mediaFileId));
    for (const item of items) {
      if (!attachedIds.has(item.mediaFileId)) {
        throw new ResourceNotFoundError(
          'One or more media files are not attached to this service.',
        );
      }
    }

    const reordered = await this.serviceRepository.reorderServiceMedia(
      businessId,
      serviceId,
      items,
    );
    if (reordered.length === 0) {
      return [];
    }

    const mediaMap = await this.serviceMediaPort.getTenantMediaByIds(
      businessId,
      reordered.map((entry) => entry.mediaFileId),
    );

    return reordered.map((entry) => {
      const asset = mediaMap.get(entry.mediaFileId);
      return {
        ...entry,
        url: asset?.url ?? null,
        mimeType: asset?.mimeType ?? null,
        fileSizeBytes: asset?.fileSizeBytes ?? null,
      };
    });
  }
}
