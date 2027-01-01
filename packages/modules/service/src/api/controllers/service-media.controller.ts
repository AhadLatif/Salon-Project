import { getTenantContext, getUuidParam, respondOk, validateBody } from '@salon/shared';
import type { NextFunction, Request, Response } from 'express';
import { toServiceMediaItemResponse } from '../../application/presenters/service-media.presenter.js';
import type { AttachServiceMediaUseCase } from '../../application/use-cases/attach-service-media.use-case.js';
import type { DetachServiceMediaUseCase } from '../../application/use-cases/detach-service-media.use-case.js';
import type { ListServiceMediaUseCase } from '../../application/use-cases/list-service-media.use-case.js';
import type { ReorderServiceMediaUseCase } from '../../application/use-cases/reorder-service-media.use-case.js';
import {
  attachServiceMediaSchema,
  reorderServiceMediaSchema,
} from '../dtos/service-media.schema.js';

export class ServiceMediaController {
  constructor(
    private readonly listServiceMediaUseCase: ListServiceMediaUseCase,
    private readonly attachServiceMediaUseCase: AttachServiceMediaUseCase,
    private readonly reorderServiceMediaUseCase: ReorderServiceMediaUseCase,
    private readonly detachServiceMediaUseCase: DetachServiceMediaUseCase,
  ) {}

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { businessId } = getTenantContext(req);
      const serviceId = getUuidParam(req, 'serviceId');

      const items = await this.listServiceMediaUseCase.execute(businessId, serviceId);
      respondOk(res, 200, {
        media: items.map((item) => toServiceMediaItemResponse(item)),
      });
    } catch (err) {
      next(err);
    }
  }

  async attach(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { businessId } = getTenantContext(req);
      const serviceId = getUuidParam(req, 'serviceId');
      const data = validateBody(
        attachServiceMediaSchema,
        req.body,
        'Invalid service media payload',
      );

      const item = await this.attachServiceMediaUseCase.execute(businessId, serviceId, data);
      respondOk(res, 201, {
        item: toServiceMediaItemResponse(item),
      });
    } catch (err) {
      next(err);
    }
  }

  async reorder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { businessId } = getTenantContext(req);
      const serviceId = getUuidParam(req, 'serviceId');
      const data = validateBody(
        reorderServiceMediaSchema,
        req.body,
        'Invalid service media reorder payload',
      );

      const items = await this.reorderServiceMediaUseCase.execute(
        businessId,
        serviceId,
        data.items,
      );
      respondOk(res, 200, {
        media: items.map((item) => toServiceMediaItemResponse(item)),
      });
    } catch (err) {
      next(err);
    }
  }

  async detach(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { businessId } = getTenantContext(req);
      const serviceId = getUuidParam(req, 'serviceId');
      const mediaFileId = getUuidParam(req, 'mediaFileId');

      const result = await this.detachServiceMediaUseCase.execute(
        businessId,
        serviceId,
        mediaFileId,
      );
      respondOk(res, 200, result);
    } catch (err) {
      next(err);
    }
  }
}
