import type { db } from '@salon/database';
import type { PermissionCode } from '@salon/shared';
import { type RequestHandler, Router } from 'express';
import { ServiceController } from './api/controllers/service.controller.js';
import { ServiceCategoryController } from './api/controllers/service-category.controller.js';
import { ServiceMediaController } from './api/controllers/service-media.controller.js';
import { serviceOpenApiRegistry } from './api/docs/service.openapi.js';
import type { IBranchValidator } from './application/ports/branch-validator.port.js';
import type { IServiceMediaPort } from './application/ports/service-media.port.js';
import {
  type IServiceQueryService,
  ServiceQueryService,
} from './application/services/service-query.service.js';
import { AssignServiceToBranchUseCase } from './application/use-cases/assign-service-to-branch.use-case.js';
import { AttachServiceMediaUseCase } from './application/use-cases/attach-service-media.use-case.js';
import { CreateCategoryUseCase } from './application/use-cases/create-category.use-case.js';
import { CreateServiceUseCase } from './application/use-cases/create-service.use-case.js';
import { DeactivateCategoryUseCase } from './application/use-cases/deactivate-category.use-case.js';
import { DeactivateServiceUseCase } from './application/use-cases/deactivate-service.use-case.js';
import { DetachServiceMediaUseCase } from './application/use-cases/detach-service-media.use-case.js';
import { GetCategoriesUseCase } from './application/use-cases/get-categories.use-case.js';
import { GetServiceBranchAssignmentsUseCase } from './application/use-cases/get-service-branch-assignments.use-case.js';
import { GetServiceByIdUseCase } from './application/use-cases/get-service-by-id.use-case.js';
import { GetServicesUseCase } from './application/use-cases/get-services.use-case.js';
import { ListServiceMediaUseCase } from './application/use-cases/list-service-media.use-case.js';
import { ReorderServiceMediaUseCase } from './application/use-cases/reorder-service-media.use-case.js';
import { UnassignServiceFromBranchUseCase } from './application/use-cases/unassign-service-from-branch.use-case.js';
import { UpdateCategoryUseCase } from './application/use-cases/update-category.use-case.js';
import { UpdateServiceUseCase } from './application/use-cases/update-service.use-case.js';
import { ServiceRepository } from './infrastructure/repositories/service.repository.js';
import { ServiceCategoryRepository } from './infrastructure/repositories/service-category.repository.js';

// --- EXPORT ALL PORTS, DTOS, ENTITIES, SERVICES ---
export * from './api/controllers/service.controller.js';
export * from './api/controllers/service-category.controller.js';
export * from './api/controllers/service-media.controller.js';
export * from './api/docs/service.openapi.js';
export * from './api/dtos/assign-branch.schema.js';
export * from './api/dtos/create-category.schema.js';
export * from './api/dtos/create-service.schema.js';
export * from './api/dtos/service-media.schema.js';
export * from './api/dtos/update-category.schema.js';
export * from './api/dtos/update-service.schema.js';
export * from './application/ports/branch-validator.port.js';
export * from './application/ports/service-category-repository.port.js';
export * from './application/ports/service-media.port.js';
export * from './application/ports/service-repository.port.js';
export * from './application/presenters/service-media.presenter.js';
export * from './application/services/service-query.service.js';
export * from './application/use-cases/assign-service-to-branch.use-case.js';
export * from './application/use-cases/attach-service-media.use-case.js';
export * from './application/use-cases/create-category.use-case.js';
export * from './application/use-cases/create-service.use-case.js';
export * from './application/use-cases/deactivate-category.use-case.js';
export * from './application/use-cases/deactivate-service.use-case.js';
export * from './application/use-cases/detach-service-media.use-case.js';
export * from './application/use-cases/get-categories.use-case.js';
export * from './application/use-cases/get-service-branch-assignments.use-case.js';
export * from './application/use-cases/get-service-by-id.use-case.js';
export * from './application/use-cases/get-services.use-case.js';
export * from './application/use-cases/list-service-media.use-case.js';
export * from './application/use-cases/reorder-service-media.use-case.js';
export * from './application/use-cases/unassign-service-from-branch.use-case.js';
export * from './application/use-cases/update-category.use-case.js';
export * from './application/use-cases/update-service.use-case.js';
export * from './domain/entities/service.entity.js';
export * from './domain/entities/service-category.entity.js';
export * from './domain/entities/service-media.entity.js';
export * from './infrastructure/repositories/service.repository.js';
export * from './infrastructure/repositories/service-category.repository.js';

export { serviceOpenApiRegistry };

export interface ServiceModuleDependencies {
  database: typeof db;
  authMiddleware: RequestHandler;
  tenantMiddleware: RequestHandler;
  requirePermission: (permissionCode: PermissionCode) => RequestHandler;
  branchValidator: IBranchValidator;
  mediaPort?: IServiceMediaPort;
}

export interface ServiceModule {
  serviceRouter: Router;
  serviceQueryService: IServiceQueryService;
  useCases: {
    createCategoryUseCase: CreateCategoryUseCase;
    getCategoriesUseCase: GetCategoriesUseCase;
    updateCategoryUseCase: UpdateCategoryUseCase;
    deactivateCategoryUseCase: DeactivateCategoryUseCase;
    createServiceUseCase: CreateServiceUseCase;
    getServiceByIdUseCase: GetServiceByIdUseCase;
    getServicesUseCase: GetServicesUseCase;
    updateServiceUseCase: UpdateServiceUseCase;
    deactivateServiceUseCase: DeactivateServiceUseCase;
    assignServiceToBranchUseCase: AssignServiceToBranchUseCase;
    unassignServiceFromBranchUseCase: UnassignServiceFromBranchUseCase;
    getServiceBranchAssignmentsUseCase: GetServiceBranchAssignmentsUseCase;
    listServiceMediaUseCase: ListServiceMediaUseCase;
    attachServiceMediaUseCase: AttachServiceMediaUseCase;
    reorderServiceMediaUseCase: ReorderServiceMediaUseCase;
    detachServiceMediaUseCase: DetachServiceMediaUseCase;
  };
}

export function createServiceModule(deps: ServiceModuleDependencies): ServiceModule {
  // 1. Repositories & Services
  const categoryRepo = new ServiceCategoryRepository(deps.database);
  const serviceRepo = new ServiceRepository(deps.database);
  const serviceQueryService = new ServiceQueryService(serviceRepo);

  // 2. Use Cases (Categories)
  const createCategoryUseCase = new CreateCategoryUseCase(categoryRepo);
  const getCategoriesUseCase = new GetCategoriesUseCase(categoryRepo);
  const updateCategoryUseCase = new UpdateCategoryUseCase(categoryRepo);
  const deactivateCategoryUseCase = new DeactivateCategoryUseCase(categoryRepo);

  // 3. Use Cases (Services)
  const createServiceUseCase = new CreateServiceUseCase(serviceRepo, categoryRepo);
  const getServiceByIdUseCase = new GetServiceByIdUseCase(serviceRepo);
  const getServicesUseCase = new GetServicesUseCase(serviceRepo);
  const updateServiceUseCase = new UpdateServiceUseCase(serviceRepo, categoryRepo);
  const deactivateServiceUseCase = new DeactivateServiceUseCase(serviceRepo);
  const assignServiceToBranchUseCase = new AssignServiceToBranchUseCase(
    serviceRepo,
    deps.branchValidator,
  );
  const unassignServiceFromBranchUseCase = new UnassignServiceFromBranchUseCase(serviceRepo);
  const getServiceBranchAssignmentsUseCase = new GetServiceBranchAssignmentsUseCase(serviceRepo);

  const listServiceMediaUseCase = new ListServiceMediaUseCase(serviceRepo, deps.mediaPort);
  const attachServiceMediaUseCase = new AttachServiceMediaUseCase(serviceRepo, deps.mediaPort);
  const reorderServiceMediaUseCase = new ReorderServiceMediaUseCase(serviceRepo, deps.mediaPort);
  const detachServiceMediaUseCase = new DetachServiceMediaUseCase(serviceRepo, deps.mediaPort);

  // 4. Controllers
  const categoryController = new ServiceCategoryController(
    createCategoryUseCase,
    getCategoriesUseCase,
    updateCategoryUseCase,
    deactivateCategoryUseCase,
  );

  const serviceController = new ServiceController(
    createServiceUseCase,
    getServiceByIdUseCase,
    getServicesUseCase,
    updateServiceUseCase,
    deactivateServiceUseCase,
    assignServiceToBranchUseCase,
    unassignServiceFromBranchUseCase,
    getServiceBranchAssignmentsUseCase,
    getCategoriesUseCase,
  );

  const serviceMediaController = new ServiceMediaController(
    listServiceMediaUseCase,
    attachServiceMediaUseCase,
    reorderServiceMediaUseCase,
    detachServiceMediaUseCase,
  );

  // 5. Routers
  const router = Router({ mergeParams: true });

  // Common middleware for all service routes
  router.use(deps.authMiddleware);
  router.use(deps.tenantMiddleware);

  // --- Category Routes ---
  const categoryRouter = Router({ mergeParams: true });
  categoryRouter.post(
    '/',
    deps.requirePermission('service.create'),
    categoryController.createCategory,
  );
  categoryRouter.get('/', deps.requirePermission('service.read'), categoryController.getCategories);
  categoryRouter.patch(
    '/:categoryId',
    deps.requirePermission('service.update'),
    categoryController.updateCategory,
  );
  categoryRouter.delete(
    '/:categoryId',
    deps.requirePermission('service.delete'),
    categoryController.deactivateCategory,
  );

  // --- Service Routes ---
  const serviceResourceRouter = Router({ mergeParams: true });
  serviceResourceRouter.post(
    '/',
    deps.requirePermission('service.create'),
    serviceController.createService,
  );
  serviceResourceRouter.get(
    '/',
    deps.requirePermission('service.read'),
    serviceController.getServices,
  );
  serviceResourceRouter.get(
    '/:serviceId',
    deps.requirePermission('service.read'),
    serviceController.getServiceById,
  );
  serviceResourceRouter.patch(
    '/:serviceId',
    deps.requirePermission('service.update'),
    serviceController.updateService,
  );
  serviceResourceRouter.delete(
    '/:serviceId',
    deps.requirePermission('service.delete'),
    serviceController.deactivateService,
  );

  // --- Branch Assignment Routes (Nested under Service) ---
  serviceResourceRouter.post(
    '/:serviceId/branches',
    deps.requirePermission('service.update'),
    serviceController.assignToBranch,
  );
  serviceResourceRouter.get(
    '/:serviceId/branches',
    deps.requirePermission('service.read'),
    serviceController.getBranchAssignments,
  );
  serviceResourceRouter.delete(
    '/:serviceId/branches/:branchId',
    deps.requirePermission('service.update'),
    serviceController.unassignFromBranch,
  );

  // --- Service Media Routes (Nested under Service) ---
  serviceResourceRouter.get(
    '/:serviceId/media',
    deps.requirePermission('service.read'),
    serviceMediaController.list.bind(serviceMediaController),
  );
  serviceResourceRouter.post(
    '/:serviceId/media',
    deps.requirePermission('service.update'),
    serviceMediaController.attach.bind(serviceMediaController),
  );
  serviceResourceRouter.patch(
    '/:serviceId/media/order',
    deps.requirePermission('service.update'),
    serviceMediaController.reorder.bind(serviceMediaController),
  );
  serviceResourceRouter.delete(
    '/:serviceId/media/:mediaFileId',
    deps.requirePermission('service.update'),
    serviceMediaController.detach.bind(serviceMediaController),
  );

  // Mount routers to the root module router
  router.use('/service-categories', categoryRouter);
  router.use('/services', serviceResourceRouter);

  return {
    serviceRouter: router,
    serviceQueryService,
    useCases: {
      createCategoryUseCase,
      getCategoriesUseCase,
      updateCategoryUseCase,
      deactivateCategoryUseCase,
      createServiceUseCase,
      getServiceByIdUseCase,
      getServicesUseCase,
      updateServiceUseCase,
      deactivateServiceUseCase,
      assignServiceToBranchUseCase,
      unassignServiceFromBranchUseCase,
      getServiceBranchAssignmentsUseCase,
      listServiceMediaUseCase,
      attachServiceMediaUseCase,
      reorderServiceMediaUseCase,
      detachServiceMediaUseCase,
    },
  };
}
