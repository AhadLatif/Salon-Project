import { type Database, mediaFiles } from '@salon/database';
import { ConflictError, extractPostgresError, handleUniqueConstraint } from '@salon/shared';
import { and, count, desc, eq, inArray, isNull } from 'drizzle-orm';
import type {
  CreateMediaFileRecord,
  IMediaRepository,
  ListTenantMediaOptions,
  ListTenantMediaResult,
} from '../../application/ports/media-repository.port.js';
import type { MediaFileEntity, MediaStatus } from '../../domain/entities/media-file.entity.js';

// PostgreSQL raises 23001 (restrict_violation) for ON DELETE RESTRICT foreign keys
// and 23503 (foreign_key_violation) for ON DELETE NO ACTION foreign keys.
const MEDIA_REFERENCE_VIOLATION_SQLSTATES = new Set(['23001', '23503']);
const MEDIA_IN_USE_CONFLICT_MESSAGE =
  'Media file is currently in use and must be detached before deletion.';

function toMediaFileEntity(row: typeof mediaFiles.$inferSelect): MediaFileEntity {
  return {
    id: row.id,
    businessId: row.businessId,
    uploadedByUserId: row.uploadedByUserId,
    originalFilename: row.originalFilename,
    storageKey: row.storageKey,
    mimeType: row.mimeType,
    fileSizeBytes: row.fileSizeBytes,
    checksumSha256: row.checksumSha256,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class MediaRepository implements IMediaRepository {
  constructor(private readonly db: Database) {}

  async create(input: CreateMediaFileRecord): Promise<MediaFileEntity> {
    try {
      const [row] = await this.db
        .insert(mediaFiles)
        .values({
          id: input.id,
          businessId: input.businessId,
          uploadedByUserId: input.uploadedByUserId,
          originalFilename: input.originalFilename,
          storageKey: input.storageKey,
          mimeType: input.mimeType,
          fileSizeBytes: input.fileSizeBytes,
          checksumSha256: input.checksumSha256,
          status: input.status,
        })
        .returning();

      if (!row) {
        throw new Error('Failed to persist media file record.');
      }

      return toMediaFileEntity(row);
    } catch (err) {
      handleUniqueConstraint(err, {
        uq_media_files_storage_key: 'A media asset with this storage key already exists.',
      });
    }
  }

  async updateStatus(id: string, status: MediaStatus): Promise<MediaFileEntity | null> {
    const [row] = await this.db
      .update(mediaFiles)
      .set({
        status,
        updatedAt: new Date(),
      })
      .where(eq(mediaFiles.id, id))
      .returning();

    return row ? toMediaFileEntity(row) : null;
  }

  async findByIdForBusiness(businessId: string, mediaId: string): Promise<MediaFileEntity | null> {
    const [row] = await this.db
      .select()
      .from(mediaFiles)
      .where(and(eq(mediaFiles.businessId, businessId), eq(mediaFiles.id, mediaId)))
      .limit(1);

    return row ? toMediaFileEntity(row) : null;
  }

  async findAvailableByIdsForBusiness(
    businessId: string,
    mediaIds: string[],
  ): Promise<MediaFileEntity[]> {
    const uniqueIds = Array.from(new Set(mediaIds));
    if (uniqueIds.length === 0) {
      return [];
    }

    const rows = await this.db
      .select()
      .from(mediaFiles)
      .where(
        and(
          eq(mediaFiles.businessId, businessId),
          inArray(mediaFiles.id, uniqueIds),
          eq(mediaFiles.status, 'available'),
        ),
      );

    return rows.map(toMediaFileEntity);
  }

  async listByBusiness(
    businessId: string,
    options: ListTenantMediaOptions,
  ): Promise<ListTenantMediaResult> {
    const whereClause = options.status
      ? and(eq(mediaFiles.businessId, businessId), eq(mediaFiles.status, options.status))
      : eq(mediaFiles.businessId, businessId);

    const [rows, countRows] = await Promise.all([
      this.db
        .select()
        .from(mediaFiles)
        .where(whereClause)
        .orderBy(desc(mediaFiles.createdAt), desc(mediaFiles.id))
        .limit(options.limit)
        .offset(options.offset),
      this.db.select({ total: count() }).from(mediaFiles).where(whereClause),
    ]);

    return {
      items: rows.map(toMediaFileEntity),
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  async deleteForBusiness(businessId: string, mediaId: string): Promise<MediaFileEntity | null> {
    try {
      const [deleted] = await this.db
        .delete(mediaFiles)
        .where(and(eq(mediaFiles.businessId, businessId), eq(mediaFiles.id, mediaId)))
        .returning();

      return deleted ? toMediaFileEntity(deleted) : null;
    } catch (err) {
      const pgErr = extractPostgresError(err);
      if (pgErr?.code && MEDIA_REFERENCE_VIOLATION_SQLSTATES.has(pgErr.code)) {
        throw new ConflictError(MEDIA_IN_USE_CONFLICT_MESSAGE);
      }
      throw err;
    }
  }

  async findByIdForUser(userId: string, mediaId: string): Promise<MediaFileEntity | null> {
    const [row] = await this.db
      .select()
      .from(mediaFiles)
      .where(
        and(
          isNull(mediaFiles.businessId),
          eq(mediaFiles.uploadedByUserId, userId),
          eq(mediaFiles.id, mediaId),
        ),
      )
      .limit(1);

    return row ? toMediaFileEntity(row) : null;
  }

  async deleteForUser(userId: string, mediaId: string): Promise<MediaFileEntity | null> {
    try {
      const [deleted] = await this.db
        .delete(mediaFiles)
        .where(
          and(
            isNull(mediaFiles.businessId),
            eq(mediaFiles.uploadedByUserId, userId),
            eq(mediaFiles.id, mediaId),
          ),
        )
        .returning();

      return deleted ? toMediaFileEntity(deleted) : null;
    } catch (err) {
      const pgErr = extractPostgresError(err);
      if (pgErr?.code && MEDIA_REFERENCE_VIOLATION_SQLSTATES.has(pgErr.code)) {
        throw new ConflictError(MEDIA_IN_USE_CONFLICT_MESSAGE);
      }
      throw err;
    }
  }
}
