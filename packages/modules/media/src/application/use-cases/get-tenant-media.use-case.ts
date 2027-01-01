import { ResourceNotFoundError } from '@salon/shared';
import type { MediaFileEntity } from '../../domain/entities/media-file.entity.js';
import type { IMediaRepository } from '../ports/media-repository.port.js';

export class GetTenantMediaUseCase {
  constructor(private readonly repository: IMediaRepository) {}

  async execute(businessId: string, mediaId: string): Promise<MediaFileEntity> {
    const media = await this.repository.findByIdForBusiness(businessId, mediaId);
    if (!media || media.status === 'deleted') {
      throw new ResourceNotFoundError('Media file not found');
    }
    return media;
  }
}
