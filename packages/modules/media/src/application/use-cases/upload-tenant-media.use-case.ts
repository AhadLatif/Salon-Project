import { generateId } from '@salon/database';
import { ServiceUnavailableError } from '@salon/shared';
import type { MediaFileEntity } from '../../domain/entities/media-file.entity.js';
import {
  buildTenantMediaStorageKey,
  validateImageUpload,
} from '../../domain/policies/media-validation.policy.js';
import type { IMediaRepository } from '../ports/media-repository.port.js';
import type { IMediaStorage } from '../ports/media-storage.port.js';

export interface UploadTenantMediaInput {
  businessId: string;
  uploadedByUserId: string;
  buffer: Buffer;
  originalFilename?: string | undefined;
}

export class UploadTenantMediaUseCase {
  constructor(
    private readonly repository: IMediaRepository,
    private readonly storage: IMediaStorage,
    private readonly maxFileSizeBytes: number,
    private readonly idGenerator: () => string = generateId,
  ) {}

  async execute(input: UploadTenantMediaInput): Promise<MediaFileEntity> {
    // 1. Validate binary payload and size BEFORE touching DB or object storage.
    const validated = validateImageUpload({
      buffer: input.buffer,
      maxFileSizeBytes: this.maxFileSizeBytes,
      originalFilename: input.originalFilename,
    });

    // 2. Generate caller-side UUIDv7 and deterministic immutable storage key.
    const mediaId = this.idGenerator();
    const storageKey = buildTenantMediaStorageKey(input.businessId, mediaId, validated.extension);

    // 3. Persist initial `uploading` metadata row.
    await this.repository.create({
      id: mediaId,
      businessId: input.businessId,
      uploadedByUserId: input.uploadedByUserId,
      originalFilename: validated.sanitizedFilename,
      storageKey,
      mimeType: validated.mimeType,
      fileSizeBytes: validated.fileSizeBytes,
      checksumSha256: validated.checksumSha256,
      status: 'uploading',
    });

    // 4. Write object to storage; mark row `failed` on storage error.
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

    // 5. Promote row to `available`; clean up storage object if DB update fails.
    try {
      const available = await this.repository.updateStatus(mediaId, 'available');
      if (!available) {
        throw new Error('Failed to mark uploaded media file as available.');
      }
      return available;
    } catch (finalizeErr) {
      try {
        await this.storage.deleteObject(storageKey);
      } catch {
        // Best-effort orphan cleanup; preserve original database failure.
      }
      throw finalizeErr;
    }
  }
}
