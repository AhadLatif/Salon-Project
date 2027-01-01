import { getTenantContext, getUuidParam, respondOk, validateBody } from '@salon/shared';
import type { NextFunction, Request, Response } from 'express';
import { toStaffPortfolioItemResponse } from '../../application/presenters/staff-portfolio.presenter.js';
import type { AddStaffPortfolioItemUseCase } from '../../application/use-cases/add-staff-portfolio-item.use-case.js';
import type { ListStaffPortfolioUseCase } from '../../application/use-cases/list-staff-portfolio.use-case.js';
import type { RemoveStaffPortfolioItemUseCase } from '../../application/use-cases/remove-staff-portfolio-item.use-case.js';
import type { UpdateStaffPortfolioItemUseCase } from '../../application/use-cases/update-staff-portfolio-item.use-case.js';
import {
  addStaffPortfolioItemSchema,
  updateStaffPortfolioItemSchema,
} from '../dtos/staff-portfolio.schema.js';

export class StaffPortfolioController {
  constructor(
    private readonly listStaffPortfolioUseCase: ListStaffPortfolioUseCase,
    private readonly addStaffPortfolioItemUseCase: AddStaffPortfolioItemUseCase,
    private readonly updateStaffPortfolioItemUseCase: UpdateStaffPortfolioItemUseCase,
    private readonly removeStaffPortfolioItemUseCase: RemoveStaffPortfolioItemUseCase,
  ) {}

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { businessId } = getTenantContext(req);
      const staffMemberId = getUuidParam(req, 'staffMemberId');

      const items = await this.listStaffPortfolioUseCase.execute(businessId, staffMemberId);
      respondOk(res, 200, {
        portfolio: items.map((item) => toStaffPortfolioItemResponse(item)),
      });
    } catch (err) {
      next(err);
    }
  }

  async add(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { businessId } = getTenantContext(req);
      const staffMemberId = getUuidParam(req, 'staffMemberId');
      const data = validateBody(
        addStaffPortfolioItemSchema,
        req.body,
        'Invalid staff portfolio item data',
      );

      const item = await this.addStaffPortfolioItemUseCase.execute(businessId, staffMemberId, data);
      respondOk(res, 201, {
        item: toStaffPortfolioItemResponse(item),
      });
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { businessId } = getTenantContext(req);
      const staffMemberId = getUuidParam(req, 'staffMemberId');
      const mediaFileId = getUuidParam(req, 'mediaFileId');
      const data = validateBody(
        updateStaffPortfolioItemSchema,
        req.body,
        'Invalid staff portfolio update data',
      );

      const item = await this.updateStaffPortfolioItemUseCase.execute(
        businessId,
        staffMemberId,
        mediaFileId,
        data,
      );
      respondOk(res, 200, {
        item: toStaffPortfolioItemResponse(item),
      });
    } catch (err) {
      next(err);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { businessId } = getTenantContext(req);
      const staffMemberId = getUuidParam(req, 'staffMemberId');
      const mediaFileId = getUuidParam(req, 'mediaFileId');

      const result = await this.removeStaffPortfolioItemUseCase.execute(
        businessId,
        staffMemberId,
        mediaFileId,
      );
      respondOk(res, 200, result);
    } catch (err) {
      next(err);
    }
  }
}
