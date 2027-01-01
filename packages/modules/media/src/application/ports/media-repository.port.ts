import type { MediaFileEntity, MediaStatus } from '../../domain/entities/media-file.entity.js';

export interface CreateMediaFileRecord {
  id: string;
  businessId: string | null;
  uploadedByUserId: string | null;
  originalFilename: string;
  storageKey: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  status: MediaStatus;
}

export interface ListTenantMediaOptions {
  limit: number;
  offset: number;
  status?: MediaStatus | undefined;
}

export interface ListTenantMediaResult {
  items: MediaFileEntity[];
  total: number;
}

export interface IMediaRepository {
  create(input: CreateMediaFileRecord): Promise<MediaFileEntity>;
  updateStatus(id: string, status: MediaStatus): Promise<MediaFileEntity | null>;
  findByIdForBusiness(businessId: string, mediaId: string): Promise<MediaFileEntity | null>;
  findAvailableByIdsForBusiness(businessId: string, mediaIds: string[]): Promise<MediaFileEntity[]>;
  listByBusiness(
    businessId: string,
    options: ListTenantMediaOptions,
  ): Promise<ListTenantMediaResult>;
  deleteForBusiness(businessId: string, mediaId: string): Promise<MediaFileEntity | null>;
  findByIdForUser(userId: string, mediaId: string): Promise<MediaFileEntity | null>;
  deleteForUser(userId: string, mediaId: string): Promise<MediaFileEntity | null>;
}
