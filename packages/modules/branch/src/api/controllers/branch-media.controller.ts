import { getTenantContext, getUuidParam, respondOk, validateBody } from '@salon/shared';
import type { NextFunction, Request, Response } from 'express';
import type { AttachBranchMediaUseCase } from '../../application/use-cases/attach-branch-media.use-case.js';
import type { DetachBranchMediaUseCase } from '../../application/use-cases/detach-branch-media.use-case.js';
import type { ListBranchMediaUseCase } from '../../application/use-cases/list-branch-media.use-case.js';
import type { ReorderBranchMediaUseCase } from '../../application/use-cases/reorder-branch-media.use-case.js';
import { attachBranchMediaSchema, reorderBranchMediaSchema } from '../dtos/branch-media.schema.js';

export class BranchMediaController {
  constructor(
    private readonly listBranchMediaUseCase: ListBranchMediaUseCase,
    private readonly attachBranchMediaUseCase: AttachBranchMediaUseCase,
    private readonly reorderBranchMediaUseCase: ReorderBranchMediaUseCase,
    private readonly detachBranchMediaUseCase: DetachBranchMediaUseCase,
  ) {}

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { businessId, memberId, roleId } = getTenantContext(req);
      const branchId = getUuidParam(req, 'branchId');

      const items = await this.listBranchMediaUseCase.execute(businessId, branchId, {
        memberId,
        roleId,
      });

      respondOk(res, 200, { media: items }, { total: items.length });
    } catch (error) {
      next(error);
    }
  };

  public attach = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { businessId, memberId, roleId } = getTenantContext(req);
      const branchId = getUuidParam(req, 'branchId');
      const data = validateBody(attachBranchMediaSchema, req.body, 'Invalid branch media data');

      const item = await this.attachBranchMediaUseCase.execute(businessId, branchId, data, {
        memberId,
        roleId,
      });

      respondOk(res, 201, { media: item });
    } catch (error) {
      next(error);
    }
  };

  public reorder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { businessId, memberId, roleId } = getTenantContext(req);
      const branchId = getUuidParam(req, 'branchId');
      const data = validateBody(
        reorderBranchMediaSchema,
        req.body,
        'Invalid branch media order data',
      );

      const items = await this.reorderBranchMediaUseCase.execute(businessId, branchId, data.items, {
        memberId,
        roleId,
      });

      respondOk(res, 200, { media: items }, { total: items.length });
    } catch (error) {
      next(error);
    }
  };

  public detach = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { businessId, memberId, roleId } = getTenantContext(req);
      const branchId = getUuidParam(req, 'branchId');
      const mediaFileId = getUuidParam(req, 'mediaFileId');

      const result = await this.detachBranchMediaUseCase.execute(
        businessId,
        branchId,
        mediaFileId,
        { memberId, roleId },
      );

      respondOk(res, 200, result);
    } catch (error) {
      next(error);
    }
  };
}
