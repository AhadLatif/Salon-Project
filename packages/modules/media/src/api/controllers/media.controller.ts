import {
  getTenantContext,
  respondOk,
  UnauthorizedError,
  ValidationError,
  validateParams,
  validateQuery,
} from '@salon/shared';
import type { NextFunction, Request, Response } from 'express';
import type { IMediaStorage } from '../../application/ports/media-storage.port.js';
import { toMediaFileResponse } from '../../application/presenters/media-file.presenter.js';
import type { DeleteTenantMediaUseCase } from '../../application/use-cases/delete-tenant-media.use-case.js';
import type { GetTenantMediaUseCase } from '../../application/use-cases/get-tenant-media.use-case.js';
import type { ListTenantMediaUseCase } from '../../application/use-cases/list-tenant-media.use-case.js';
import type { UploadTenantMediaUseCase } from '../../application/use-cases/upload-tenant-media.use-case.js';
import { listMediaQuerySchema, mediaIdParamsSchema } from '../dtos/media.schema.js';

interface AuthenticatedMediaRequest extends Request {
  user?: {
    userId: string;
    email?: string;
  };
}

export class MediaController {
  constructor(
    private readonly uploadTenantMedia: UploadTenantMediaUseCase,
    private readonly getTenantMedia: GetTenantMediaUseCase,
    private readonly listTenantMedia: ListTenantMediaUseCase,
    private readonly deleteTenantMedia: DeleteTenantMediaUseCase,
    private readonly storage: Pick<IMediaStorage, 'getPublicUrl'>,
  ) {}

  async upload(req: AuthenticatedMediaRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { businessId } = getTenantContext(req);
      const userId = req.user?.userId;
      if (!userId) {
        throw new UnauthorizedError('Authentication required');
      }

      if (!req.file) {
        throw new ValidationError('Image file is required under the "file" field.', {
          file: 'A JPEG, PNG, or WebP image file is required.',
        });
      }

      const media = await this.uploadTenantMedia.execute({
        businessId,
        uploadedByUserId: userId,
        buffer: req.file.buffer,
        originalFilename: req.file.originalname,
      });

      respondOk(res, 201, { media: toMediaFileResponse(media, this.storage) });
    } catch (err) {
      next(err);
    }
  }

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { businessId } = getTenantContext(req);
      const query = validateQuery(listMediaQuerySchema, req.query);

      const result = await this.listTenantMedia.execute({
        businessId,
        limit: query.limit,
        offset: query.offset,
        status: query.status,
      });

      const items = result.items.map((item) => toMediaFileResponse(item, this.storage));
      respondOk(res, 200, items, {
        total: result.total,
        limit: result.limit,
        offset: result.offset,
      });
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { businessId } = getTenantContext(req);
      const { mediaId } = validateParams(mediaIdParamsSchema, {
        businessId,
        mediaId: req.params.mediaId,
      });

      const media = await this.getTenantMedia.execute(businessId, mediaId);
      respondOk(res, 200, { media: toMediaFileResponse(media, this.storage) });
    } catch (err) {
      next(err);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { businessId } = getTenantContext(req);
      const { mediaId } = validateParams(mediaIdParamsSchema, {
        businessId,
        mediaId: req.params.mediaId,
      });

      const result = await this.deleteTenantMedia.execute(businessId, mediaId);
      respondOk(res, 200, result);
    } catch (err) {
      next(err);
    }
  }
}
