import { generateId } from '@salon/database';
import { ResourceNotFoundError, ServiceUnavailableError } from '@salon/shared';
import type { MediaFileEntity, MediaStatus } from '../../domain/entities/media-file.entity.js';
import {
  buildUserAvatarStorageKey,
  validateImageUpload,
} from '../../domain/policies/media-validation.policy.js';
import type { MediaLogger } from '../ports/media-logger.port.js';
import type { IMediaRepository } from '../ports/media-repository.port.js';
import type { IMediaStorage } from '../ports/media-storage.port.js';

export interface ResolvedMediaAsset {
  id: string;
  businessId: string | null;
  uploadedByUserId: string | null;
  originalFilename: string;
  storageKey: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  status: MediaStatus;
  url: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UploadPersonalImageInput {
  userId: string;
  buffer: Buffer;
  originalFilename?: string | undefined;
}

/**
 * Shared query and personal-asset service exported from `@salon/media` for consumption
 * by sibling modules via narrow structural port interfaces wired at `apps/api`.
 */
export class MediaQueryService {
  constructor(
    private readonly repository: IMediaRepository,
    private readonly storage: IMediaStorage,
    private readonly maxFileSizeBytes: number,
    private readonly logger?: MediaLogger,
    private readonly idGenerator: () => string = generateId,
  ) {}

  async assertTenantMediaAvailable(
    businessId: string,
    mediaId: string,
  ): Promise<ResolvedMediaAsset> {
    const media = await this.repository.findByIdForBusiness(businessId, mediaId);
    if (media?.status !== 'available') {
      throw new ResourceNotFoundError('Media file not found');
    }
    return this.toResolvedAsset(media);
  }

  async getTenantMediaByIds(
    businessId: string,
    mediaIds: string[],
  ): Promise<Map<string, ResolvedMediaAsset>> {
    const result = new Map<string, ResolvedMediaAsset>();
    if (mediaIds.length === 0) {
      return result;
    }

    const rows = await this.repository.findAvailableByIdsForBusiness(businessId, mediaIds);
    for (const row of rows) {
      result.set(row.id, this.toResolvedAsset(row));
    }
    return result;
  }

  resolvePublicUrl(storageKey: string): string {
    return this.storage.getPublicUrl(storageKey);
  }

  async uploadPersonalImage(input: UploadPersonalImageInput): Promise<ResolvedMediaAsset> {
    const validated = validateImageUpload({
      buffer: input.buffer,
      maxFileSizeBytes: this.maxFileSizeBytes,
      originalFilename: input.originalFilename,
    });

    const mediaId = this.idGenerator();
    const storageKey = buildUserAvatarStorageKey(input.userId, mediaId, validated.extension);

    await this.repository.create({
      id: mediaId,
      businessId: null,
      uploadedByUserId: input.userId,
      originalFilename: validated.sanitizedFilename,
      storageKey,
      mimeType: validated.mimeType,
      fileSizeBytes: validated.fileSizeBytes,
      checksumSha256: validated.checksumSha256,
      status: 'uploading',
    });

    try {
      await this.storage.putObject({
        key: storageKey,
        body: input.buffer,
        contentType: validated.mimeType,
      });
    } catch (uploadErr) {
      try {
        await this.repository.updateStatus(mediaId, 'failed');
      } catch {
        // Swallow secondary failure so the primary storage error surfaces cleanly.
      }
      throw new ServiceUnavailableError('Failed to upload media to storage.', uploadErr);
    }

    try {
      const available = await this.repository.updateStatus(mediaId, 'available');
      if (!available) {
        throw new Error('Failed to mark uploaded media file as available.');
      }
      return this.toResolvedAsset(available);
    } catch (finalizeErr) {
      try {
        await this.storage.deleteObject(storageKey);
      } catch {
        // Best-effort orphan cleanup; preserve original database failure.
      }
      throw finalizeErr;
    }
  }

  async deletePersonalImage(userId: string, mediaId: string): Promise<void> {
    const deleted = await this.repository.deleteForUser(userId, mediaId);
    if (!deleted) {
      throw new ResourceNotFoundError('Media file not found');
    }

    try {
      await this.storage.deleteObject(deleted.storageKey);
    } catch (err) {
      this.logger?.warn(
        {
          mediaId: deleted.id,
          userId,
          storageKey: deleted.storageKey,
          error: err instanceof Error ? err.message : String(err),
        },
        'Failed to remove personal media object from storage after database deletion',
      );
    }
  }

  private toResolvedAsset(entity: MediaFileEntity): ResolvedMediaAsset {
    return {
      id: entity.id,
      businessId: entity.businessId,
      uploadedByUserId: entity.uploadedByUserId,
      originalFilename: entity.originalFilename,
      storageKey: entity.storageKey,
      mimeType: entity.mimeType,
      fileSizeBytes: entity.fileSizeBytes,
      checksumSha256: entity.checksumSha256,
      status: entity.status,
      url: this.storage.getPublicUrl(entity.storageKey),
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
