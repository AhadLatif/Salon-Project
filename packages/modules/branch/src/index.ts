import type { db } from '@salon/database';
import { type RequestHandler, Router } from 'express';
import { BranchController } from './api/controllers/branch.controller.js';
import { BranchMediaController } from './api/controllers/branch-media.controller.js';
import type { IBranchAccessFilterPort } from './application/ports/branch-access-filter.port.js';
import type { IBranchAddressLookup } from './application/ports/branch-address-lookup.port.js';
import type { IBranchAppointmentGuardPort } from './application/ports/branch-appointment-guard.port.js';
import type { IBranchMediaPort } from './application/ports/branch-media.port.js';
import {
  BranchQueryService,
  type IBranchQueryService,
} from './application/services/branch-query.service.js';
import { AttachBranchMediaUseCase } from './application/use-cases/attach-branch-media.use-case.js';
import { CreateBranchUseCase } from './application/use-cases/create-branch.use-case.js';
import { DeleteBranchUseCase } from './application/use-cases/delete-branch.use-case.js';
import { DetachBranchMediaUseCase } from './application/use-cases/detach-branch-media.use-case.js';
import { FindBranchAddressUseCase } from './application/use-cases/find-branch-address.use-case.js';
import { GetBranchByIdUseCase } from './application/use-cases/get-branch-by-id.use-case.js';
import { GetBusinessBranchesUseCase } from './application/use-cases/get-business-branches.use-case.js';
import { ListBranchMediaUseCase } from './application/use-cases/list-branch-media.use-case.js';
import { ReorderBranchMediaUseCase } from './application/use-cases/reorder-branch-media.use-case.js';
import { ReplaceBranchOpeningHoursUseCase } from './application/use-cases/replace-branch-opening-hours.use-case.js';
import { SuggestBranchAddressesUseCase } from './application/use-cases/suggest-branch-addresses.use-case.js';
import { UpdateBranchUseCase } from './application/use-cases/update-branch.use-case.js';
import { BranchRepository } from './infrastructure/repositories/branch.repository.js';

export * from './api/controllers/branch.controller.js';
export * from './api/controllers/branch-media.controller.js';
export * from './api/docs/branch.openapi.js';
export * from './api/dtos/branch-media.schema.js';
export * from './api/dtos/create-branch.schema.js';
export * from './api/dtos/update-branch.schema.js';
export * from './api/dtos/update-branch-hours.schema.js';
export * from './application/ports/branch-access-filter.port.js';
export * from './application/ports/branch-appointment-guard.port.js';
export * from './application/ports/branch-media.port.js';
export * from './application/ports/branch-repository.port.js';
export * from './application/presenters/branch.presenter.js';
export * from './application/presenters/branch-media.presenter.js';
export * from './application/services/branch-query.service.js';
export * from './application/use-cases/attach-branch-media.use-case.js';
export * from './application/use-cases/create-branch.use-case.js';
export * from './application/use-cases/delete-branch.use-case.js';
export * from './application/use-cases/detach-branch-media.use-case.js';
export * from './application/use-cases/get-branch-by-id.use-case.js';
export * from './application/use-cases/get-business-branches.use-case.js';
export * from './application/use-cases/list-branch-media.use-case.js';
export * from './application/use-cases/reorder-branch-media.use-case.js';
export * from './application/use-cases/replace-branch-opening-hours.use-case.js';
export * from './application/use-cases/update-branch.use-case.js';
export * from './domain/entities/branch.entity.js';
export * from './domain/entities/branch-media.entity.js';
export * from './infrastructure/repositories/branch.repository.js';

export interface BranchModuleDependencies {
  addressLookup: IBranchAddressLookup;
  authorizeAddressLookup: RequestHandler;
  addressLookupLimiter: RequestHandler;
  database: typeof db;
  authMiddleware: RequestHandler;
  tenantMiddleware: RequestHandler;
  requirePermission: (permissionCode: string) => RequestHandler;
  branchAccessFilter: IBranchAccessFilterPort;
  appointmentGuard?: IBranchAppointmentGuardPort;
  mediaPort?: IBranchMediaPort | undefined;
}

export interface BranchModule {
  branchRouter: Router;
  onboardingLocationRouter: Router;
  branchQueryService: IBranchQueryService;
  useCases: {
    createBranchUseCase: CreateBranchUseCase;
    updateBranchUseCase: UpdateBranchUseCase;
    replaceBranchOpeningHoursUseCase: ReplaceBranchOpeningHoursUseCase;
    getBranchByIdUseCase: GetBranchByIdUseCase;
    getBusinessBranchesUseCase: GetBusinessBranchesUseCase;
    deleteBranchUseCase: DeleteBranchUseCase;
    listBranchMediaUseCase: ListBranchMediaUseCase;
    attachBranchMediaUseCase: AttachBranchMediaUseCase;
    reorderBranchMediaUseCase: ReorderBranchMediaUseCase;
    detachBranchMediaUseCase: DetachBranchMediaUseCase;
  };
}

export function createBranchModule(deps: BranchModuleDependencies): BranchModule {
  const branchRepository = new BranchRepository(deps.database);
  const branchQueryService = new BranchQueryService(branchRepository);

  const createBranchUseCase = new CreateBranchUseCase(branchRepository);
  const updateBranchUseCase = new UpdateBranchUseCase(branchRepository, deps.branchAccessFilter);
  const replaceBranchOpeningHoursUseCase = new ReplaceBranchOpeningHoursUseCase(
    branchRepository,
    deps.branchAccessFilter,
  );
  const getBranchByIdUseCase = new GetBranchByIdUseCase(branchRepository, deps.branchAccessFilter);
  const getBusinessBranchesUseCase = new GetBusinessBranchesUseCase(
    branchRepository,
    deps.branchAccessFilter,
  );
  const deleteBranchUseCase = new DeleteBranchUseCase(branchRepository, deps.appointmentGuard);
  const listBranchMediaUseCase = new ListBranchMediaUseCase(
    branchRepository,
    deps.branchAccessFilter,
    deps.mediaPort,
  );
  const attachBranchMediaUseCase = new AttachBranchMediaUseCase(
    branchRepository,
    deps.branchAccessFilter,
    deps.mediaPort,
  );
  const reorderBranchMediaUseCase = new ReorderBranchMediaUseCase(
    branchRepository,
    deps.branchAccessFilter,
    deps.mediaPort,
  );
  const detachBranchMediaUseCase = new DetachBranchMediaUseCase(
    branchRepository,
    deps.branchAccessFilter,
    deps.mediaPort,
  );

  const branchController = new BranchController(
    createBranchUseCase,
    updateBranchUseCase,
    replaceBranchOpeningHoursUseCase,
    getBranchByIdUseCase,
    getBusinessBranchesUseCase,
    deleteBranchUseCase,
    new SuggestBranchAddressesUseCase(deps.addressLookup),
    new FindBranchAddressUseCase(deps.addressLookup),
  );
  const branchMediaController = new BranchMediaController(
    listBranchMediaUseCase,
    attachBranchMediaUseCase,
    reorderBranchMediaUseCase,
    detachBranchMediaUseCase,
  );

  const branchRouter = Router({ mergeParams: true });
  const onboardingLocationRouter = Router();
  onboardingLocationRouter.use(deps.authMiddleware, deps.addressLookupLimiter);
  onboardingLocationRouter.get('/address-suggestions', branchController.suggestOnboardingAddresses);
  onboardingLocationRouter.post('/address-from-location', branchController.findOnboardingAddress);

  // Middleware applied to all branch routes: authenticated business members
  // can read the salon's branches to discover locations and populate workspace selectors.
  branchRouter.use(deps.authMiddleware);
  branchRouter.use(deps.tenantMiddleware);

  branchRouter.get('/', branchController.getBranches);
  branchRouter.get(
    '/address-suggestions',
    deps.authorizeAddressLookup,
    deps.addressLookupLimiter,
    branchController.suggestAddresses,
  );
  branchRouter.post(
    '/address-from-location',
    deps.authorizeAddressLookup,
    deps.addressLookupLimiter,
    branchController.findAddressFromLocation,
  );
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

  branchRouter.get('/:branchId/media', branchMediaController.list);
  branchRouter.post(
    '/:branchId/media',
    deps.requirePermission('branch.update'),
    branchMediaController.attach,
  );
  branchRouter.patch(
    '/:branchId/media/order',
    deps.requirePermission('branch.update'),
    branchMediaController.reorder,
  );
  branchRouter.delete(
    '/:branchId/media/:mediaFileId',
    deps.requirePermission('branch.update'),
    branchMediaController.detach,
  );

  return {
    branchRouter,
    onboardingLocationRouter,
    branchQueryService,
    useCases: {
      createBranchUseCase,
      updateBranchUseCase,
      replaceBranchOpeningHoursUseCase,
      getBranchByIdUseCase,
      getBusinessBranchesUseCase,
      deleteBranchUseCase,
      listBranchMediaUseCase,
      attachBranchMediaUseCase,
      reorderBranchMediaUseCase,
      detachBranchMediaUseCase,
    },
  };
}
