import type { db } from '@salon/database';
import { type RequestHandler, Router } from 'express';
import { BranchController } from './api/controllers/branch.controller.js';
import type { IBranchAccessFilterPort } from './application/ports/branch-access-filter.port.js';
import {
  BranchQueryService,
  type IBranchQueryService,
} from './application/services/branch-query.service.js';
import { CreateBranchUseCase } from './application/use-cases/create-branch.use-case.js';
import { DeleteBranchUseCase } from './application/use-cases/delete-branch.use-case.js';
import { GetBranchByIdUseCase } from './application/use-cases/get-branch-by-id.use-case.js';
import { GetBusinessBranchesUseCase } from './application/use-cases/get-business-branches.use-case.js';
import { ReplaceBranchOpeningHoursUseCase } from './application/use-cases/replace-branch-opening-hours.use-case.js';
import { UpdateBranchUseCase } from './application/use-cases/update-branch.use-case.js';
import { BranchRepository } from './infrastructure/repositories/branch.repository.js';

export * from './api/controllers/branch.controller.js';
export * from './api/docs/branch.openapi.js';
export * from './api/dtos/create-branch.schema.js';
export * from './api/dtos/update-branch.schema.js';
export * from './api/dtos/update-branch-hours.schema.js';
export * from './application/ports/branch-access-filter.port.js';
export * from './application/ports/branch-repository.port.js';
export * from './application/services/branch-query.service.js';
export * from './application/use-cases/create-branch.use-case.js';
export * from './application/use-cases/delete-branch.use-case.js';
export * from './application/use-cases/get-branch-by-id.use-case.js';
export * from './application/use-cases/get-business-branches.use-case.js';
export * from './application/use-cases/replace-branch-opening-hours.use-case.js';
export * from './application/use-cases/update-branch.use-case.js';
export * from './domain/entities/branch.entity.js';
export * from './infrastructure/repositories/branch.repository.js';

export interface BranchModuleDependencies {
  database: typeof db;
  authMiddleware: RequestHandler;
  tenantMiddleware: RequestHandler;
  requirePermission: (permissionCode: string) => RequestHandler;
  branchAccessFilter?: IBranchAccessFilterPort;
}

export interface BranchModule {
  branchRouter: Router;
  branchQueryService: IBranchQueryService;
  useCases: {
    createBranchUseCase: CreateBranchUseCase;
    updateBranchUseCase: UpdateBranchUseCase;
    replaceBranchOpeningHoursUseCase: ReplaceBranchOpeningHoursUseCase;
    getBranchByIdUseCase: GetBranchByIdUseCase;
    getBusinessBranchesUseCase: GetBusinessBranchesUseCase;
    deleteBranchUseCase: DeleteBranchUseCase;
  };
}

export function createBranchModule(deps: BranchModuleDependencies): BranchModule {
  const branchRepository = new BranchRepository(deps.database);
  const branchQueryService = new BranchQueryService(branchRepository);

  const createBranchUseCase = new CreateBranchUseCase(branchRepository);
  const updateBranchUseCase = new UpdateBranchUseCase(branchRepository);
  const replaceBranchOpeningHoursUseCase = new ReplaceBranchOpeningHoursUseCase(branchRepository);
  const getBranchByIdUseCase = new GetBranchByIdUseCase(branchRepository, deps.branchAccessFilter);
  const getBusinessBranchesUseCase = new GetBusinessBranchesUseCase(
    branchRepository,
    deps.branchAccessFilter,
  );
  const deleteBranchUseCase = new DeleteBranchUseCase(branchRepository);

  const branchController = new BranchController(
    createBranchUseCase,
    updateBranchUseCase,
    replaceBranchOpeningHoursUseCase,
    getBranchByIdUseCase,
    getBusinessBranchesUseCase,
    deleteBranchUseCase,
  );

  const branchRouter = Router({ mergeParams: true });

  // Middleware applied to all branch routes: authenticated business members
  // can read the salon's branches to discover locations and populate workspace selectors.
  branchRouter.use(deps.authMiddleware);
  branchRouter.use(deps.tenantMiddleware);

  branchRouter.get('/', branchController.getBranches);
  branchRouter.get('/:branchId', branchController.getBranchById);

  branchRouter.post('/', deps.requirePermission('branch.create'), branchController.createBranch);

  branchRouter.patch(
    '/:branchId',
    deps.requirePermission('branch.update'),
    branchController.updateBranch,
  );

  branchRouter.put(
    '/:branchId/hours',
    deps.requirePermission('branch.update'),
    branchController.updateBranchHours,
  );

  branchRouter.delete(
    '/:branchId',
    deps.requirePermission('branch.delete'),
    branchController.deleteBranch,
  );

  return {
    branchRouter,
    branchQueryService,
    useCases: {
      createBranchUseCase,
      updateBranchUseCase,
      replaceBranchOpeningHoursUseCase,
      getBranchByIdUseCase,
      getBusinessBranchesUseCase,
      deleteBranchUseCase,
    },
  };
}
