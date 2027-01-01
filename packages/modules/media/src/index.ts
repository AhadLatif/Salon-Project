import type { Database } from '@salon/database';
import { type RequestHandler, Router } from 'express';
import { MediaController } from './api/controllers/media.controller.js';
import { createUploadImageMiddleware } from './api/middlewares/upload-image.middleware.js';
import type { MediaLogger } from './application/ports/media-logger.port.js';
import type { IMediaStorage } from './application/ports/media-storage.port.js';
import { MediaQueryService } from './application/services/media-query.service.js';
import { DeleteTenantMediaUseCase } from './application/use-cases/delete-tenant-media.use-case.js';
import { GetTenantMediaUseCase } from './application/use-cases/get-tenant-media.use-case.js';
import { ListTenantMediaUseCase } from './application/use-cases/list-tenant-media.use-case.js';
import { UploadTenantMediaUseCase } from './application/use-cases/upload-tenant-media.use-case.js';
import { MediaRepository } from './infrastructure/repositories/media.repository.js';

export { mediaOpenApiRegistry } from './api/docs/media.openapi.js';
export { createUploadImageMiddleware } from './api/middlewares/upload-image.middleware.js';
export type { MediaLogger } from './application/ports/media-logger.port.js';
export type {
  CreateMediaFileRecord,
  IMediaRepository,
  ListTenantMediaOptions,
  ListTenantMediaResult,
} from './application/ports/media-repository.port.js';
export type {
  IMediaStorage,
  PutMediaObjectInput,
} from './application/ports/media-storage.port.js';
export type { MediaFileResponse } from './application/presenters/media-file.presenter.js';
export {
  MediaQueryService,
  type ResolvedMediaAsset,
  type UploadPersonalImageInput,
} from './application/services/media-query.service.js';
export type { MediaFileEntity, MediaStatus } from './domain/entities/media-file.entity.js';
export {
  ALLOWED_MEDIA_MIME_TYPES,
  type AllowedMediaExtension,
  type AllowedMediaMimeType,
  buildTenantMediaStorageKey,
  buildUserAvatarStorageKey,
  detectImageMimeFromMagicBytes,
  MEDIA_MIME_TO_EXTENSION,
  sanitizeOriginalFilename,
  type ValidatedImageUpload,
  type ValidateImageUploadInput,
  validateImageUpload,
} from './domain/policies/media-validation.policy.js';
export {
  createMediaStorage,
  type MediaStorageFactoryConfig,
} from './infrastructure/storage/create-media-storage.js';
export {
  InMemoryMediaStorage,
  type StoredMemoryObject,
} from './infrastructure/storage/in-memory-media.storage.js';
export {
  LocalMediaStorage,
  type LocalMediaStorageOptions,
} from './infrastructure/storage/local-media.storage.js';
export {
  type S3CommandSender,
  S3MediaStorage,
  type S3MediaStorageOptions,
} from './infrastructure/storage/s3-media.storage.js';

export interface MediaModuleDependencies {
  database: Database;
  storage: IMediaStorage;
  authMiddleware: RequestHandler;
  tenantMiddleware: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
  uploadRateLimiter: RequestHandler;
  maxFileSizeBytes: number;
  logger?: MediaLogger;
}

export interface MediaModule {
  mediaRouter: Router;
  mediaQueryService: MediaQueryService;
}

export function createMediaModule({
  database,
  storage,
  authMiddleware,
  tenantMiddleware,
  requirePermission,
  uploadRateLimiter,
  maxFileSizeBytes,
  logger,
}: MediaModuleDependencies): MediaModule {
  // Fail-closed security boundary: never mount media routes without required guards or limits.
  if (!database) {
    throw new Error('Security misconfiguration: database is required for media routes');
  }
  if (!storage) {
    throw new Error('Security misconfiguration: storage is required for media routes');
  }
  if (!authMiddleware) {
    throw new Error('Security misconfiguration: authMiddleware is required for media routes');
  }
  if (!tenantMiddleware) {
    throw new Error('Security misconfiguration: tenantMiddleware is required for media routes');
  }
  if (!requirePermission) {
    throw new Error('Security misconfiguration: requirePermission is required for media routes');
  }
  if (!uploadRateLimiter) {
    throw new Error('Security misconfiguration: uploadRateLimiter is required for media routes');
  }
  if (!Number.isInteger(maxFileSizeBytes) || maxFileSizeBytes <= 0) {
    throw new Error(
      'Security misconfiguration: maxFileSizeBytes must be a positive integer for media routes',
    );
  }

  const repository = new MediaRepository(database);
  const uploadTenantMediaUseCase = new UploadTenantMediaUseCase(
    repository,
    storage,
    maxFileSizeBytes,
  );
  const getTenantMediaUseCase = new GetTenantMediaUseCase(repository);
  const listTenantMediaUseCase = new ListTenantMediaUseCase(repository);
  const deleteTenantMediaUseCase = new DeleteTenantMediaUseCase(repository, storage, logger);
  const mediaQueryService = new MediaQueryService(repository, storage, maxFileSizeBytes, logger);

  const controller = new MediaController(
    uploadTenantMediaUseCase,
    getTenantMediaUseCase,
    listTenantMediaUseCase,
    deleteTenantMediaUseCase,
    storage,
  );

  const uploadImageMiddleware = createUploadImageMiddleware(maxFileSizeBytes);

  const mediaRouter = Router({ mergeParams: true });
  mediaRouter.use(authMiddleware, tenantMiddleware);
  mediaRouter.post(
    '/',
    uploadRateLimiter,
    requirePermission('media.manage'),
    uploadImageMiddleware,
    controller.upload.bind(controller),
  );
  mediaRouter.get('/', requirePermission('media.read'), controller.list.bind(controller));
  mediaRouter.get(
    '/:mediaId',
    requirePermission('media.read'),
    controller.getById.bind(controller),
  );
  mediaRouter.delete(
    '/:mediaId',
    requirePermission('media.manage'),
    controller.remove.bind(controller),
  );

  return {
    mediaRouter,
    mediaQueryService,
  };
}
