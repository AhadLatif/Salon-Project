import { ResourceNotFoundError } from '@salon/shared';
import type { MediaLogger } from '../ports/media-logger.port.js';
import type { IMediaRepository } from '../ports/media-repository.port.js';
import type { IMediaStorage } from '../ports/media-storage.port.js';

export interface DeleteTenantMediaResult {
  id: string;
  deleted: true;
}

export class DeleteTenantMediaUseCase {
  constructor(
    private readonly repository: IMediaRepository,
    private readonly storage: IMediaStorage,
    private readonly logger?: MediaLogger,
  ) {}

  async execute(businessId: string, mediaId: string): Promise<DeleteTenantMediaResult> {
    // Atomic DELETE lets PostgreSQL enforce ON DELETE RESTRICT across all referencing
    // tables without cross-module SQL or TOCTOU races; 23503 maps to ConflictError (409).
    const deleted = await this.repository.deleteForBusiness(businessId, mediaId);
    if (!deleted) {
      throw new ResourceNotFoundError('Media file not found');
    }

    // DB state is already committed; best-effort object deletion must not turn a successful
    // delete into a 500 error.
    try {
      await this.storage.deleteObject(deleted.storageKey);
    } catch (err) {
      this.logger?.warn(
        {
          mediaId: deleted.id,
          businessId,
          storageKey: deleted.storageKey,
          error: err instanceof Error ? err.message : String(err),
        },
        'Failed to remove media object from storage after database deletion',
      );
    }

    return {
      id: deleted.id,
      deleted: true,
    };
  }
}
