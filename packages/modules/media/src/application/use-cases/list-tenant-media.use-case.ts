import type { MediaFileEntity, MediaStatus } from '../../domain/entities/media-file.entity.js';
import type { IMediaRepository } from '../ports/media-repository.port.js';

export interface ListTenantMediaInput {
  businessId: string;
  limit: number;
  offset: number;
  status?: MediaStatus | undefined;
}

export interface ListTenantMediaOutput {
  items: MediaFileEntity[];
  total: number;
  limit: number;
  offset: number;
}

export class ListTenantMediaUseCase {
  constructor(private readonly repository: IMediaRepository) {}

  async execute(input: ListTenantMediaInput): Promise<ListTenantMediaOutput> {
    const statusFilter: MediaStatus = input.status ?? 'available';
    const { items, total } = await this.repository.listByBusiness(input.businessId, {
      limit: input.limit,
      offset: input.offset,
      status: statusFilter,
    });

    return {
      items,
      total,
      limit: input.limit,
      offset: input.offset,
    };
  }
}
