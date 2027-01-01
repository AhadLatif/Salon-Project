import { OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import {
  ConflictError,
  ResourceNotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from '@salon/shared';
import { describe, expect, it, vi } from 'vitest';
import type { MediaLogger } from '../src/application/ports/media-logger.port.js';
import type {
  CreateMediaFileRecord,
  IMediaRepository,
  ListTenantMediaOptions,
  ListTenantMediaResult,
} from '../src/application/ports/media-repository.port.js';
import type { IMediaStorage } from '../src/application/ports/media-storage.port.js';
import { toMediaFileResponse } from '../src/application/presenters/media-file.presenter.js';
import { MediaQueryService } from '../src/application/services/media-query.service.js';
import { DeleteTenantMediaUseCase } from '../src/application/use-cases/delete-tenant-media.use-case.js';
import { GetTenantMediaUseCase } from '../src/application/use-cases/get-tenant-media.use-case.js';
import { ListTenantMediaUseCase } from '../src/application/use-cases/list-tenant-media.use-case.js';
import { UploadTenantMediaUseCase } from '../src/application/use-cases/upload-tenant-media.use-case.js';
import type { MediaFileEntity, MediaStatus } from '../src/domain/entities/media-file.entity.js';
import { createMediaModule, mediaOpenApiRegistry } from '../src/index.js';
import { InMemoryMediaStorage } from '../src/infrastructure/storage/in-memory-media.storage.js';

const BUSINESS_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_BUSINESS_ID = '99999999-9999-4999-8999-999999999999';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const MEDIA_ID = '33333333-3333-4333-8333-333333333333';
const MAX_SIZE = 5 * 1024 * 1024;

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const VALID_WEBP = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);

function makeEntity(overrides: Partial<MediaFileEntity> = {}): MediaFileEntity {
  const now = new Date('2027-01-01T10:00:00.000Z');
  return {
    id: MEDIA_ID,
    businessId: BUSINESS_ID,
    uploadedByUserId: USER_ID,
    originalFilename: 'salon.png',
    storageKey: `tenants/${BUSINESS_ID}/${MEDIA_ID}.png`,
    mimeType: 'image/png',
    fileSizeBytes: VALID_PNG.length,
    checksumSha256: 'a'.repeat(64),
    status: 'available',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function createFakeRepo(seed: MediaFileEntity[] = []): IMediaRepository & {
  records: Map<string, MediaFileEntity>;
} {
  const records = new Map<string, MediaFileEntity>(seed.map((item) => [item.id, { ...item }]));

  return {
    records,
    create: vi.fn(async (input: CreateMediaFileRecord): Promise<MediaFileEntity> => {
      const now = new Date('2027-01-01T10:00:00.000Z');
      const entity: MediaFileEntity = {
        ...input,
        createdAt: now,
        updatedAt: now,
      };
      records.set(entity.id, entity);
      return { ...entity };
    }),
    updateStatus: vi.fn(
      async (id: string, status: MediaStatus): Promise<MediaFileEntity | null> => {
        const existing = records.get(id);
        if (!existing) return null;
        const updated: MediaFileEntity = {
          ...existing,
          status,
          updatedAt: new Date('2027-01-01T10:01:00.000Z'),
        };
        records.set(id, updated);
        return { ...updated };
      },
    ),
    findByIdForBusiness: vi.fn(
      async (businessId: string, mediaId: string): Promise<MediaFileEntity | null> => {
        const record = records.get(mediaId);
        if (!record || record.businessId !== businessId) return null;
        return { ...record };
      },
    ),
    findAvailableByIdsForBusiness: vi.fn(
      async (businessId: string, mediaIds: string[]): Promise<MediaFileEntity[]> => {
        const set = new Set(mediaIds);
        return Array.from(records.values())
          .filter(
            (record) =>
              record.businessId === businessId &&
              record.status === 'available' &&
              set.has(record.id),
          )
          .map((record) => ({ ...record }));
      },
    ),
    listByBusiness: vi.fn(
      async (
        businessId: string,
        options: ListTenantMediaOptions,
      ): Promise<ListTenantMediaResult> => {
        const filtered = Array.from(records.values()).filter(
          (record) =>
            record.businessId === businessId &&
            (options.status ? record.status === options.status : true),
        );
        return {
          items: filtered.slice(options.offset, options.offset + options.limit),
          total: filtered.length,
        };
      },
    ),
    deleteForBusiness: vi.fn(
      async (businessId: string, mediaId: string): Promise<MediaFileEntity | null> => {
        const record = records.get(mediaId);
        if (!record || record.businessId !== businessId) return null;
        records.delete(mediaId);
        return { ...record };
      },
    ),
    findByIdForUser: vi.fn(
      async (userId: string, mediaId: string): Promise<MediaFileEntity | null> => {
        const record = records.get(mediaId);
        if (!record || record.businessId !== null || record.uploadedByUserId !== userId) {
          return null;
        }
        return { ...record };
      },
    ),
    deleteForUser: vi.fn(
      async (userId: string, mediaId: string): Promise<MediaFileEntity | null> => {
        const record = records.get(mediaId);
        if (!record || record.businessId !== null || record.uploadedByUserId !== userId) {
          return null;
        }
        records.delete(mediaId);
        return { ...record };
      },
    ),
  };
}

describe('Media use cases & services', () => {
  describe('UploadTenantMediaUseCase', () => {
    it('validates, writes object to storage, and transitions record from uploading to available', async () => {
      const repo = createFakeRepo();
      const storage = new InMemoryMediaStorage('https://cdn.example.com');
      const useCase = new UploadTenantMediaUseCase(repo, storage, MAX_SIZE, () => MEDIA_ID);

      const result = await useCase.execute({
        businessId: BUSINESS_ID,
        uploadedByUserId: USER_ID,
        buffer: VALID_PNG,
        originalFilename: '../../hero.png',
      });

      expect(result.id).toBe(MEDIA_ID);
      expect(result.businessId).toBe(BUSINESS_ID);
      expect(result.uploadedByUserId).toBe(USER_ID);
      expect(result.originalFilename).toBe('hero.png');
      expect(result.mimeType).toBe('image/png');
      expect(result.status).toBe('available');
      expect(result.storageKey).toBe(`tenants/${BUSINESS_ID}/${MEDIA_ID}.png`);
      expect(storage.has(result.storageKey)).toBe(true);
      expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ status: 'uploading' }));
      expect(repo.updateStatus).toHaveBeenCalledWith(MEDIA_ID, 'available');
    });

    it('rejects invalid magic bytes BEFORE touching DB or storage', async () => {
      const repo = createFakeRepo();
      const storage: IMediaStorage = {
        putObject: vi.fn(),
        deleteObject: vi.fn(),
        getPublicUrl: vi.fn(),
      };
      const useCase = new UploadTenantMediaUseCase(repo, storage, MAX_SIZE, () => MEDIA_ID);

      await expect(
        useCase.execute({
          businessId: BUSINESS_ID,
          uploadedByUserId: USER_ID,
          buffer: Buffer.from('<svg><script>alert(1)</script></svg>'),
          originalFilename: 'logo.jpg',
        }),
      ).rejects.toThrow(ValidationError);

      expect(repo.create).not.toHaveBeenCalled();
      expect(storage.putObject).not.toHaveBeenCalled();
    });

    it('marks DB record failed and throws ServiceUnavailableError when storage.putObject fails', async () => {
      const repo = createFakeRepo();
      const storage: IMediaStorage = {
        putObject: vi.fn().mockRejectedValue(new Error('R2 timeout')),
        deleteObject: vi.fn(),
        getPublicUrl: vi.fn(),
      };
      const useCase = new UploadTenantMediaUseCase(repo, storage, MAX_SIZE, () => MEDIA_ID);

      await expect(
        useCase.execute({
          businessId: BUSINESS_ID,
          uploadedByUserId: USER_ID,
          buffer: VALID_PNG,
          originalFilename: 'logo.png',
        }),
      ).rejects.toThrow(ServiceUnavailableError);

      expect(repo.updateStatus).toHaveBeenCalledWith(MEDIA_ID, 'failed');
      expect(repo.records.get(MEDIA_ID)?.status).toBe('failed');
    });

    it('still surfaces ServiceUnavailableError even if marking failed throws a secondary DB error', async () => {
      const repo = createFakeRepo();
      vi.mocked(repo.updateStatus).mockRejectedValueOnce(new Error('DB connection dropped'));
      const storage: IMediaStorage = {
        putObject: vi.fn().mockRejectedValue(new Error('R2 down')),
        deleteObject: vi.fn(),
        getPublicUrl: vi.fn(),
      };
      const useCase = new UploadTenantMediaUseCase(repo, storage, MAX_SIZE, () => MEDIA_ID);

      await expect(
        useCase.execute({
          businessId: BUSINESS_ID,
          uploadedByUserId: USER_ID,
          buffer: VALID_PNG,
          originalFilename: 'logo.png',
        }),
      ).rejects.toThrow(ServiceUnavailableError);
    });

    it('deletes uploaded storage object when DB updateStatus(available) fails or returns null', async () => {
      const repo = createFakeRepo();
      vi.mocked(repo.updateStatus).mockRejectedValueOnce(new Error('DB deadlock'));
      const storage = new InMemoryMediaStorage('https://cdn.example.com');
      const deleteSpy = vi.spyOn(storage, 'deleteObject');
      const useCase = new UploadTenantMediaUseCase(repo, storage, MAX_SIZE, () => MEDIA_ID);

      await expect(
        useCase.execute({
          businessId: BUSINESS_ID,
          uploadedByUserId: USER_ID,
          buffer: VALID_PNG,
          originalFilename: 'logo.png',
        }),
      ).rejects.toThrow('DB deadlock');

      const expectedKey = `tenants/${BUSINESS_ID}/${MEDIA_ID}.png`;
      expect(deleteSpy).toHaveBeenCalledWith(expectedKey);
      expect(storage.has(expectedKey)).toBe(false);

      // Also verify null return path cleans up storage object.
      vi.mocked(repo.updateStatus).mockResolvedValueOnce(null);
      await expect(
        useCase.execute({
          businessId: BUSINESS_ID,
          uploadedByUserId: USER_ID,
          buffer: VALID_PNG,
          originalFilename: 'logo.png',
        }),
      ).rejects.toThrow('Failed to mark uploaded media file as available.');

      expect(storage.has(expectedKey)).toBe(false);
    });
  });

  describe('GetTenantMediaUseCase', () => {
    it('returns the media entity when owned by the business and not deleted', async () => {
      const entity = makeEntity();
      const repo = createFakeRepo([entity]);
      const useCase = new GetTenantMediaUseCase(repo);

      await expect(useCase.execute(BUSINESS_ID, MEDIA_ID)).resolves.toEqual(entity);
    });

    it('throws ResourceNotFoundError when missing, cross-tenant, or status is deleted', async () => {
      const deletedEntity = makeEntity({
        id: '44444444-4444-4444-8444-444444444444',
        status: 'deleted',
      });
      const otherTenantEntity = makeEntity({
        id: '55555555-5555-4555-8555-555555555555',
        businessId: OTHER_BUSINESS_ID,
      });
      const repo = createFakeRepo([deletedEntity, otherTenantEntity]);
      const useCase = new GetTenantMediaUseCase(repo);

      await expect(useCase.execute(BUSINESS_ID, MEDIA_ID)).rejects.toThrow(ResourceNotFoundError);
      await expect(useCase.execute(BUSINESS_ID, deletedEntity.id)).rejects.toThrow(
        ResourceNotFoundError,
      );
      await expect(useCase.execute(BUSINESS_ID, otherTenantEntity.id)).rejects.toThrow(
        ResourceNotFoundError,
      );
    });
  });

  describe('ListTenantMediaUseCase', () => {
    it('defaults status filter to available when omitted and respects explicit status filter', async () => {
      const available = makeEntity({
        id: '11111111-1111-4111-8111-000000000001',
        status: 'available',
      });
      const failed = makeEntity({ id: '11111111-1111-4111-8111-000000000002', status: 'failed' });
      const repo = createFakeRepo([available, failed]);
      const useCase = new ListTenantMediaUseCase(repo);

      const defaultRes = await useCase.execute({ businessId: BUSINESS_ID, limit: 20, offset: 0 });
      expect(defaultRes.items).toHaveLength(1);
      expect(defaultRes.items[0]?.id).toBe(available.id);
      expect(defaultRes.total).toBe(1);
      expect(defaultRes.limit).toBe(20);
      expect(defaultRes.offset).toBe(0);

      const failedRes = await useCase.execute({
        businessId: BUSINESS_ID,
        limit: 10,
        offset: 0,
        status: 'failed',
      });
      expect(failedRes.items).toHaveLength(1);
      expect(failedRes.items[0]?.id).toBe(failed.id);
    });
  });

  describe('DeleteTenantMediaUseCase', () => {
    it('deletes record and removes object from storage', async () => {
      const entity = makeEntity();
      const repo = createFakeRepo([entity]);
      const storage = new InMemoryMediaStorage('https://cdn.example.com');
      await storage.putObject({
        key: entity.storageKey,
        body: VALID_PNG,
        contentType: entity.mimeType,
      });

      const useCase = new DeleteTenantMediaUseCase(repo, storage);
      const res = await useCase.execute(BUSINESS_ID, entity.id);

      expect(res).toEqual({ id: entity.id, deleted: true });
      expect(repo.records.has(entity.id)).toBe(false);
      expect(storage.has(entity.storageKey)).toBe(false);
    });

    it('throws ResourceNotFoundError when media does not exist for tenant', async () => {
      const repo = createFakeRepo();
      const storage = new InMemoryMediaStorage('https://cdn.example.com');
      const useCase = new DeleteTenantMediaUseCase(repo, storage);

      await expect(useCase.execute(BUSINESS_ID, MEDIA_ID)).rejects.toThrow(ResourceNotFoundError);
    });

    it('propagates ConflictError when media is referenced and skips storage deletion', async () => {
      const repo = createFakeRepo();
      vi.mocked(repo.deleteForBusiness).mockRejectedValueOnce(
        new ConflictError('Media file is currently in use and must be detached before deletion.'),
      );
      const storage: IMediaStorage = {
        putObject: vi.fn(),
        deleteObject: vi.fn(),
        getPublicUrl: vi.fn(),
      };
      const useCase = new DeleteTenantMediaUseCase(repo, storage);

      await expect(useCase.execute(BUSINESS_ID, MEDIA_ID)).rejects.toThrow(ConflictError);
      expect(storage.deleteObject).not.toHaveBeenCalled();
    });

    it('logs structured warning and succeeds when storage.deleteObject fails after DB commit', async () => {
      const entity = makeEntity();
      const repo = createFakeRepo([entity]);
      const storage: IMediaStorage = {
        putObject: vi.fn(),
        deleteObject: vi.fn().mockRejectedValue(new Error('S3 network error')),
        getPublicUrl: vi.fn(),
      };
      const logger: MediaLogger = { warn: vi.fn() };
      const useCase = new DeleteTenantMediaUseCase(repo, storage, logger);

      const res = await useCase.execute(BUSINESS_ID, entity.id);
      expect(res).toEqual({ id: entity.id, deleted: true });
      expect(logger.warn).toHaveBeenCalledWith(
        expect.objectContaining({
          mediaId: entity.id,
          businessId: BUSINESS_ID,
          storageKey: entity.storageKey,
        }),
        expect.any(String),
      );
    });
  });

  describe('MediaQueryService', () => {
    it('assertTenantMediaAvailable returns asset with resolved URL and rejects unavailable/cross-tenant assets with 404', async () => {
      const available = makeEntity();
      const uploading = makeEntity({
        id: '66666666-6666-4666-8666-666666666666',
        status: 'uploading',
      });
      const repo = createFakeRepo([available, uploading]);
      const storage = new InMemoryMediaStorage('https://cdn.example.com');
      const service = new MediaQueryService(repo, storage, MAX_SIZE);

      const resolved = await service.assertTenantMediaAvailable(BUSINESS_ID, available.id);
      expect(resolved.url).toBe(`https://cdn.example.com/${available.storageKey}`);

      await expect(
        service.assertTenantMediaAvailable(OTHER_BUSINESS_ID, available.id),
      ).rejects.toThrow(ResourceNotFoundError);
      await expect(service.assertTenantMediaAvailable(BUSINESS_ID, uploading.id)).rejects.toThrow(
        ResourceNotFoundError,
      );
    });

    it('getTenantMediaByIds batch-resolves available assets and short-circuits empty arrays', async () => {
      const first = makeEntity({ id: '77777777-7777-4777-8777-777777777771' });
      const second = makeEntity({
        id: '77777777-7777-4777-8777-777777777772',
        status: 'failed',
      });
      const repo = createFakeRepo([first, second]);
      const storage = new InMemoryMediaStorage('https://cdn.example.com');
      const service = new MediaQueryService(repo, storage, MAX_SIZE);

      const empty = await service.getTenantMediaByIds(BUSINESS_ID, []);
      expect(empty.size).toBe(0);
      expect(repo.findAvailableByIdsForBusiness).not.toHaveBeenCalled();

      const map = await service.getTenantMediaByIds(BUSINESS_ID, [first.id, second.id]);
      expect(map.size).toBe(1);
      expect(map.get(first.id)?.url).toBe(`https://cdn.example.com/${first.storageKey}`);
      expect(service.resolvePublicUrl(first.storageKey)).toBe(
        `https://cdn.example.com/${first.storageKey}`,
      );
    });

    it('uploadPersonalImage & deletePersonalImage manage user-scoped assets cleanly', async () => {
      const repo = createFakeRepo();
      const storage = new InMemoryMediaStorage('https://cdn.example.com');
      const logger: MediaLogger = { warn: vi.fn() };
      const service = new MediaQueryService(repo, storage, MAX_SIZE, logger, () => MEDIA_ID);

      const uploaded = await service.uploadPersonalImage({
        userId: USER_ID,
        buffer: VALID_WEBP,
        originalFilename: 'avatar.webp',
      });

      expect(uploaded.businessId).toBeNull();
      expect(uploaded.uploadedByUserId).toBe(USER_ID);
      expect(uploaded.storageKey).toBe(`users/${USER_ID}/${MEDIA_ID}.webp`);
      expect(uploaded.url).toBe(`https://cdn.example.com/users/${USER_ID}/${MEDIA_ID}.webp`);
      expect(storage.has(uploaded.storageKey)).toBe(true);

      await service.deletePersonalImage(USER_ID, MEDIA_ID);
      expect(storage.has(uploaded.storageKey)).toBe(false);
      await expect(service.deletePersonalImage(USER_ID, MEDIA_ID)).rejects.toThrow(
        ResourceNotFoundError,
      );
    });
  });

  describe('Presenter & fail-closed module factory', () => {
    it('toMediaFileResponse omits storageKey and serializes timestamps as ISO strings', () => {
      const entity = makeEntity();
      const storage = new InMemoryMediaStorage('https://cdn.example.com');
      const response = toMediaFileResponse(entity, storage);

      expect(response).toEqual({
        id: entity.id,
        businessId: entity.businessId,
        uploadedByUserId: entity.uploadedByUserId,
        originalFilename: entity.originalFilename,
        mimeType: entity.mimeType,
        fileSizeBytes: entity.fileSizeBytes,
        checksumSha256: entity.checksumSha256,
        status: entity.status,
        url: `https://cdn.example.com/${entity.storageKey}`,
        createdAt: '2027-01-01T10:00:00.000Z',
        updatedAt: '2027-01-01T10:00:00.000Z',
      });
      expect('storageKey' in response).toBe(false);
    });

    it('createMediaModule fails closed when required security dependencies are missing', () => {
      const noop = (_req: unknown, _res: unknown, next: () => void) => next();
      const base = {
        database: {} as never,
        storage: new InMemoryMediaStorage('https://cdn.example.com'),
        authMiddleware: noop as never,
        tenantMiddleware: noop as never,
        requirePermission: (() => noop) as never,
        uploadRateLimiter: noop as never,
        maxFileSizeBytes: MAX_SIZE,
      };

      expect(() => createMediaModule({ ...base, authMiddleware: undefined as never })).toThrow(
        /Security misconfiguration/,
      );
      expect(() => createMediaModule({ ...base, tenantMiddleware: undefined as never })).toThrow(
        /Security misconfiguration/,
      );
      expect(() => createMediaModule({ ...base, requirePermission: undefined as never })).toThrow(
        /Security misconfiguration/,
      );
      expect(() => createMediaModule({ ...base, uploadRateLimiter: undefined as never })).toThrow(
        /Security misconfiguration/,
      );
      expect(() => createMediaModule({ ...base, maxFileSizeBytes: 0 })).toThrow(
        /Security misconfiguration/,
      );
    });

    it('generates a valid OpenAPI 3.1 fragment with all four tenant media endpoints', () => {
      const doc = new OpenApiGeneratorV31(mediaOpenApiRegistry.definitions).generateDocument({
        openapi: '3.1.0',
        info: { title: 'Media Test', version: '1.0.0' },
      });

      const base = doc.paths['/api/v1/businesses/{businessId}/media'];
      const item = doc.paths['/api/v1/businesses/{businessId}/media/{mediaId}'];

      expect(base?.post).toBeDefined();
      expect(base?.get).toBeDefined();
      expect(item?.get).toBeDefined();
      expect(item?.delete).toBeDefined();
    });
  });
});
