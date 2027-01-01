import type { MediaFileEntity, MediaStatus } from '../../domain/entities/media-file.entity.js';
import type { IMediaStorage } from '../ports/media-storage.port.js';

export interface MediaFileResponse {
  id: string;
  businessId: string | null;
  uploadedByUserId: string | null;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  status: MediaStatus;
  url: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Explicit allow-list presenter for media records (DECISION-008).
 * Never exposes internal `storageKey` outside the storage boundary.
 */
export function toMediaFileResponse(
  entity: MediaFileEntity,
  storage: Pick<IMediaStorage, 'getPublicUrl'>,
): MediaFileResponse {
  return {
    id: entity.id,
    businessId: entity.businessId,
    uploadedByUserId: entity.uploadedByUserId,
    originalFilename: entity.originalFilename,
    mimeType: entity.mimeType,
    fileSizeBytes: entity.fileSizeBytes,
    checksumSha256: entity.checksumSha256,
    status: entity.status,
    url: storage.getPublicUrl(entity.storageKey),
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
