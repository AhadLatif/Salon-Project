import type {
  ServiceMediaEntity,
  ServiceMediaPurpose,
} from '../../domain/entities/service-media.entity.js';

export interface ResolvedServiceMediaItem extends ServiceMediaEntity {
  url: string | null;
  mimeType: string | null;
  fileSizeBytes: number | null;
}

/**
 * Explicit allow-list response shape for service cover/gallery media items (DECISION-008).
 */
export interface ServiceMediaItemResponse {
  serviceId: string;
  mediaFileId: string;
  purpose: ServiceMediaPurpose;
  sortOrder: number;
  isPrimary: boolean;
  url: string | null;
  mimeType: string | null;
  fileSizeBytes: number | null;
}

export function toServiceMediaItemResponse(
  item: ResolvedServiceMediaItem,
): ServiceMediaItemResponse {
  return {
    serviceId: item.serviceId,
    mediaFileId: item.mediaFileId,
    purpose: item.purpose,
    sortOrder: item.sortOrder,
    isPrimary: item.isPrimary,
    url: item.url,
    mimeType: item.mimeType,
    fileSizeBytes: item.fileSizeBytes,
  };
}
