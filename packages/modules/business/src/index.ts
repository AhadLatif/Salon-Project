import type { db } from '@salon/database';
import { type RequestHandler, Router } from 'express';
import { BusinessController } from './api/controllers/business.controller.js';
import { createTenantMiddleware } from './api/middlewares/tenant.middleware.js';
import type { IBusinessMediaPort } from './application/ports/business-media.port.js';
import type { IBusinessRepository } from './application/ports/business-repository.port.js';
import type { IIdentityStaffInvitationPort } from './application/ports/identity-staff-invitation.port.js';
import type { IOwnerStaffProvisioner } from './application/ports/owner-staff-provisioner.port.js';
import {
  BusinessQueryService,
  type IBusinessQueryService,
} from './application/services/business-query.service.js';
import {
  BusinessStaffOnboardingService,
  type IBusinessStaffOnboardingService,
} from './application/services/business-staff-onboarding.service.js';
import { CreateBusinessUseCase } from './application/use-cases/create-business.use-case.js';
import { GetBusinessByIdUseCase } from './application/use-cases/get-business-by-id.use-case.js';
import { GetMyBusinessesUseCase } from './application/use-cases/get-my-businesses.use-case.js';
import { RemoveBusinessLogoUseCase } from './application/use-cases/remove-business-logo.use-case.js';
import { SetBusinessLogoUseCase } from './application/use-cases/set-business-logo.use-case.js';
import { UpdateBusinessUseCase } from './application/use-cases/update-business.use-case.js';
import { BusinessRepository } from './infrastructure/repositories/business.repository.js';

// --- 1. EXPORT ALL PORTS, CLASSES & TYPES ---
export * from './api/controllers/business.controller.js';
export * from './api/docs/business.openapi.js';
export * from './api/dtos/create-business.schema.js';
export * from './api/dtos/set-business-logo.schema.js';
export * from './api/dtos/update-business.schema.js';
export * from './api/middlewares/tenant.middleware.js';
export * from './application/ports/business-media.port.js';
export * from './application/ports/business-repository.port.js';
export * from './application/ports/identity-staff-invitation.port.js';
export * from './application/ports/owner-staff-provisioner.port.js';
export * from './application/presenters/business.presenter.js';
export * from './application/services/business-query.service.js';
export * from './application/services/business-staff-onboarding.service.js';
export * from './application/use-cases/create-business.use-case.js';
export * from './application/use-cases/get-business-by-id.use-case.js';
export * from './application/use-cases/get-my-businesses.use-case.js';
export * from './application/use-cases/remove-business-logo.use-case.js';
export * from './application/use-cases/set-business-logo.use-case.js';
export * from './application/use-cases/update-business.use-case.js';
export * from './domain/entities/business.entity.js';
export * from './domain/entities/business-media.entity.js';
export * from './infrastructure/repositories/business.repository.js';
export type { IOwnerStaffProvisioner };

// --- 2. DEFINE MODULE DEPENDENCIES CONTRACT ---
export interface BusinessModuleDependencies {
  database: typeof db;
  authMiddleware: RequestHandler;
  requirePermission?: ((permissionCode: string) => RequestHandler) | undefined;
  identityStaffInvitationPort?: IIdentityStaffInvitationPort | undefined;
  ownerStaffProvisioner?: IOwnerStaffProvisioner | undefined;
  mediaPort?: IBusinessMediaPort | undefined;
}

export interface BusinessModule {
  businessRouter: Router;
  tenantMiddleware: RequestHandler;
  businessQueryService: IBusinessQueryService;
  businessRepository: IBusinessRepository;
  staffOnboardingService: IBusinessStaffOnboardingService;
  useCases: {
    createBusinessUseCase: CreateBusinessUseCase;
    getMyBusinessesUseCase: GetMyBusinessesUseCase;
    getBusinessByIdUseCase: GetBusinessByIdUseCase;
    updateBusinessUseCase: UpdateBusinessUseCase;
    setBusinessLogoUseCase: SetBusinessLogoUseCase;
    removeBusinessLogoUseCase: RemoveBusinessLogoUseCase;
  };
}

const noopIdentityInvitationPort: IIdentityStaffInvitationPort = {
  async findUserByEmail() {
    return null;
  },
  async issueAndSendInvitation() {
    throw new Error('IIdentityStaffInvitationPort was not wired into createBusinessModule.');
  },
  async invalidateInvitationsForBusiness() {},
  async getUserEmailsByIds() {
    return new Map();
  },
};

// --- 3. THE MODULE FACTORY ---
export function createBusinessModule(deps: BusinessModuleDependencies): BusinessModule {
  // A. Infrastructure Adapters
  const businessRepository = new BusinessRepository(deps.database);
  const businessQueryService = new BusinessQueryService(businessRepository);
  const staffOnboardingService = new BusinessStaffOnboardingService(
    businessRepository,
    deps.identityStaffInvitationPort ?? noopIdentityInvitationPort,
  );

  // B. Application Use Cases
  const createBusinessUseCase = new CreateBusinessUseCase(
    businessRepository,
    deps.ownerStaffProvisioner,
  );
  const getMyBusinessesUseCase = new GetMyBusinessesUseCase(businessRepository, deps.mediaPort);
  const getBusinessByIdUseCase = new GetBusinessByIdUseCase(businessRepository, deps.mediaPort);
  const updateBusinessUseCase = new UpdateBusinessUseCase(businessRepository, deps.mediaPort);
  const setBusinessLogoUseCase = new SetBusinessLogoUseCase(businessRepository, deps.mediaPort);
  const removeBusinessLogoUseCase = new RemoveBusinessLogoUseCase(
    businessRepository,
    deps.mediaPort,
  );

  // C. Middlewares & Controllers
  const tenantMiddleware = createTenantMiddleware(businessRepository);
  const requirePermission =
    deps.requirePermission ??
    ((permissionCode: string) => (_req, _res, next) => {
      next(
        new Error(
          `Security misconfiguration: requirePermission('${permissionCode}') was invoked but dependency was not provided to BusinessModule.`,
        ),
      );
    });

  const businessController = new BusinessController(
    createBusinessUseCase,
    getMyBusinessesUseCase,
    getBusinessByIdUseCase,
    updateBusinessUseCase,
    setBusinessLogoUseCase,
    removeBusinessLogoUseCase,
  );

  const businessRouter = Router();

  // Business Profile Routes
  businessRouter.post('/', deps.authMiddleware, businessController.create);
  businessRouter.get('/me', deps.authMiddleware, businessController.getMyBusinesses);
  businessRouter.get(
    '/:businessId',
    deps.authMiddleware,
    tenantMiddleware,
    businessController.getById,
  );
  businessRouter.patch(
    '/:businessId',
    deps.authMiddleware,
    tenantMiddleware,
    requirePermission('business.update'),
    businessController.update,
  );
  businessRouter.put(
    '/:businessId/logo',
    deps.authMiddleware,
    tenantMiddleware,
    requirePermission('business.update'),
    businessController.setLogo,
  );
  businessRouter.delete(
    '/:businessId/logo',
    deps.authMiddleware,
    tenantMiddleware,
    requirePermission('business.update'),
    businessController.removeLogo,
  );

  return {
    businessRouter,
    tenantMiddleware,
    businessQueryService,
    businessRepository,
    staffOnboardingService,
    useCases: {
      createBusinessUseCase,
      getMyBusinessesUseCase,
      getBusinessByIdUseCase,
      updateBusinessUseCase,
      setBusinessLogoUseCase,
      removeBusinessLogoUseCase,
    },
  };
}
