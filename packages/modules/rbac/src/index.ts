import type { db } from '@salon/database';
import { type RequestHandler, Router } from 'express';
import { RbacController } from './api/controllers/rbac.controller.js';
import {
  createRequireBranchContextMiddleware,
  type RequireBranchContextHandler,
} from './api/middlewares/branch-context.middleware.js';
import { createRequirePermissionMiddleware } from './api/middlewares/permission.middleware.js';
import type { IBranchValidator } from './application/ports/branch-validator.port.js';
import type { IStaffBranchAccessValidator } from './application/ports/staff-branch-access-validator.port.js';
import {
  BranchAccessService,
  type IBranchAccessService,
} from './application/services/branch-access.service.js';
import {
  type IRbacQueryService,
  RbacQueryService,
} from './application/services/rbac-query.service.js';
import { AssignMemberRoleUseCase } from './application/use-cases/assign-member-role.use-case.js';
import { CreateCustomRoleUseCase } from './application/use-cases/create-custom-role.use-case.js';
import { DeleteCustomRoleUseCase } from './application/use-cases/delete-custom-role.use-case.js';
import { GetBusinessMembersUseCase } from './application/use-cases/get-business-members.use-case.js';
import { GetBusinessRolesUseCase } from './application/use-cases/get-business-roles.use-case.js';
import { GetMyPermissionsUseCase } from './application/use-cases/get-my-permissions.use-case.js';
import { GetPermissionsCatalogUseCase } from './application/use-cases/get-permissions-catalog.use-case.js';
import { TransferOwnershipUseCase } from './application/use-cases/transfer-ownership.use-case.js';
import { UpdateRolePermissionsUseCase } from './application/use-cases/update-role-permissions.use-case.js';
import { RbacRepository } from './infrastructure/repositories/rbac.repository.js';

// --- EXPORT ALL CLASSES & TYPES ---
export * from './api/controllers/rbac.controller.js';
export * from './api/docs/rbac.openapi.js';
export * from './api/dtos/assign-member-role.schema.js';
export * from './api/dtos/create-role.schema.js';
export * from './api/dtos/transfer-ownership.schema.js';
export * from './api/dtos/update-role-permissions.schema.js';
export * from './api/middlewares/branch-context.middleware.js';
export * from './api/middlewares/permission.middleware.js';
export * from './application/ports/branch-validator.port.js';
export * from './application/ports/rbac-repository.port.js';
export * from './application/ports/staff-branch-access-validator.port.js';
export * from './application/services/branch-access.service.js';
export * from './application/services/rbac-query.service.js';
export * from './application/use-cases/assign-member-role.use-case.js';
export * from './application/use-cases/create-custom-role.use-case.js';
export * from './application/use-cases/delete-custom-role.use-case.js';
export * from './application/use-cases/get-business-members.use-case.js';
export * from './application/use-cases/get-business-roles.use-case.js';
export * from './application/use-cases/get-my-permissions.use-case.js';
export * from './application/use-cases/get-permissions-catalog.use-case.js';
export * from './application/use-cases/update-role-permissions.use-case.js';
export * from './domain/entities/role.entity.js';
export * from './infrastructure/repositories/rbac.repository.js';

export interface RbacModuleDependencies {
  database: typeof db;
  authMiddleware: RequestHandler;
  tenantMiddleware: RequestHandler;
  branchValidator: IBranchValidator;
  staffBranchValidator: IStaffBranchAccessValidator;
}

export interface RbacModule {
  rbacRouter: Router;
  requirePermission: ReturnType<typeof createRequirePermissionMiddleware>;
  requireBranchContext: RequireBranchContextHandler;
  branchAccessService: IBranchAccessService;
  rbacQueryService: IRbacQueryService;
  useCases: {
    getPermissionsCatalogUseCase: GetPermissionsCatalogUseCase;
    getBusinessRolesUseCase: GetBusinessRolesUseCase;
    createCustomRoleUseCase: CreateCustomRoleUseCase;
    updateRolePermissionsUseCase: UpdateRolePermissionsUseCase;
    deleteCustomRoleUseCase: DeleteCustomRoleUseCase;
    getBusinessMembersUseCase: GetBusinessMembersUseCase;
    assignMemberRoleUseCase: AssignMemberRoleUseCase;
    getMyPermissionsUseCase: GetMyPermissionsUseCase;
    transferOwnershipUseCase: TransferOwnershipUseCase;
  };
}

export function createRbacModule(deps: RbacModuleDependencies): RbacModule {
  const rbacRepository = new RbacRepository(deps.database);

  const getPermissionsCatalogUseCase = new GetPermissionsCatalogUseCase(rbacRepository);
  const getBusinessRolesUseCase = new GetBusinessRolesUseCase(rbacRepository);
  const createCustomRoleUseCase = new CreateCustomRoleUseCase(rbacRepository);
  const updateRolePermissionsUseCase = new UpdateRolePermissionsUseCase(rbacRepository);
  const deleteCustomRoleUseCase = new DeleteCustomRoleUseCase(rbacRepository);
  const getBusinessMembersUseCase = new GetBusinessMembersUseCase(rbacRepository);
  const assignMemberRoleUseCase = new AssignMemberRoleUseCase(rbacRepository);
  const getMyPermissionsUseCase = new GetMyPermissionsUseCase(rbacRepository);
  const transferOwnershipUseCase = new TransferOwnershipUseCase(rbacRepository);

  const requirePermission = createRequirePermissionMiddleware(rbacRepository);
  const requireBranchContext = createRequireBranchContextMiddleware(
    rbacRepository,
    deps.branchValidator,
    deps.staffBranchValidator,
  );
  const branchAccessService = new BranchAccessService(rbacRepository, deps.staffBranchValidator);
  const rbacQueryService = new RbacQueryService(rbacRepository);

  const rbacController = new RbacController(
    getPermissionsCatalogUseCase,
    getBusinessRolesUseCase,
    createCustomRoleUseCase,
    updateRolePermissionsUseCase,
    deleteCustomRoleUseCase,
    getBusinessMembersUseCase,
    assignMemberRoleUseCase,
    getMyPermissionsUseCase,
    transferOwnershipUseCase,
  );

  const rbacRouter = Router({ mergeParams: true });

  // Current Member Permissions (Self Context)
  rbacRouter.get(
    '/:businessId/me/permissions',
    deps.authMiddleware,
    deps.tenantMiddleware,
    rbacController.getMyPermissions,
  );

  // Transfer Workspace Ownership (Owner Only)
  rbacRouter.post(
    '/:businessId/transfer-ownership',
    deps.authMiddleware,
    deps.tenantMiddleware,
    rbacController.transferOwnership,
  );

  // Permission Catalog
  rbacRouter.get('/permissions/catalog', deps.authMiddleware, rbacController.getPermissions);

  // Role Management
  rbacRouter.get(
    '/:businessId/roles',
    deps.authMiddleware,
    deps.tenantMiddleware,
    requirePermission('business.roles.manage'),
    rbacController.getRoles,
  );
  rbacRouter.post(
    '/:businessId/roles',
    deps.authMiddleware,
    deps.tenantMiddleware,
    requirePermission('business.roles.manage'),
    rbacController.createRole,
  );
  rbacRouter.patch(
    '/:businessId/roles/:roleId',
    deps.authMiddleware,
    deps.tenantMiddleware,
    requirePermission('business.roles.manage'),
    rbacController.updateRolePermissions,
  );
  rbacRouter.delete(
    '/:businessId/roles/:roleId',
    deps.authMiddleware,
    deps.tenantMiddleware,
    requirePermission('business.roles.manage'),
    rbacController.deleteRole,
  );

  // Business Member Role Assignment
  rbacRouter.get(
    '/:businessId/members',
    deps.authMiddleware,
    deps.tenantMiddleware,
    requirePermission('business.roles.manage'),
    rbacController.getMembers,
  );
  rbacRouter.patch(
    '/:businessId/members/:memberId/role',
    deps.authMiddleware,
    deps.tenantMiddleware,
    requirePermission('business.roles.manage'),
    rbacController.assignRole,
  );

  return {
    rbacRouter,
    requirePermission,
    requireBranchContext,
    branchAccessService,
    rbacQueryService,
    useCases: {
      getPermissionsCatalogUseCase,
      getBusinessRolesUseCase,
      createCustomRoleUseCase,
      updateRolePermissionsUseCase,
      deleteCustomRoleUseCase,
      getBusinessMembersUseCase,
      assignMemberRoleUseCase,
      getMyPermissionsUseCase,
      transferOwnershipUseCase,
    },
  };
}
