import { createAppointmentModule } from '@salon/appointment';
import { createBranchModule, type IBranchQueryService } from '@salon/branch';
import {
  createBusinessModule,
  type IBusinessStaffOnboardingService,
  type IOwnerStaffProvisioner,
} from '@salon/business';
import { config } from '@salon/config';
import { createCustomerModule } from '@salon/customer';
import { db } from '@salon/database';
import { createIdentityModule, type IInvitationMembershipActivator } from '@salon/identity';
import { createMarketplaceModule } from '@salon/marketplace';
import { createPaymentModule } from '@salon/payment';
import {
  createRbacModule,
  type IBranchValidator,
  type IStaffBranchAccessValidator,
} from '@salon/rbac';
import { createServiceModule } from '@salon/service';
import { createStaffModule, type IStaffQueryService } from '@salon/staff';
import type { Express, RequestHandler } from 'express';
import { Router } from 'express';
import { marketplaceRateLimiter } from '../middlewares/marketplace-rate-limiter.js';
import { createOptionalAuthMiddleware } from '../middlewares/optional-auth.middleware.js';
import { registerHealthRoutes } from './health.route.js';

/**
 * CENTRAL APPLICATION MODULE INITIALIZATION & ROUTE MOUNTING
 *
 * Wires all domain modules and their cross-module dependencies in topological order:
 * 1. Identity Module (Auth & JWT)
 * 2. Business Module (Tenants & Memberships)
 * 3. RBAC Module (Roles & Permissions)
 * 4. Branch Module (Locations & Schedules)
 * 5. Service Module (Catalog & Branch Matrix)
 * 6. Staff Module (Profiles, Schedules & Allocations)
 * 7. Customer Module (Tenant CRM, Notes, Tags & B2C Favorites)
 *
 * Circular Dependency Resolution:
 * Uses lazy forwarder adapters (e.g. `branchValidatorForRbac`, `staffBranchValidatorForRbac`)
 * to allow modules initialized earlier in the pipeline to call validation services from
 * modules initialized later without tight coupling.
 *
 * Cross-module validation convention:
 * Modules receive the ACTUAL validation/query services of their dependencies (e.g.
 * `branchModule.branchQueryService`, `serviceModule.serviceQueryService`).
 * The consumer module declares a narrow port interface that the provider's service
 * satisfies structurally — no hand-rolled adapter objects in this file.
 */
export function initializeModules(app: Express): void {
  registerHealthRoutes(app);

  // Forwarding adapter: allows Identity's AcceptStaffInvitationUseCase to activate
  // 'invited' workspace memberships in Business without Identity importing Business.
  let businessStaffOnboardingService: IBusinessStaffOnboardingService;
  const invitationActivatorForIdentity: IInvitationMembershipActivator = {
    activateInvitedMember: (businessId, businessMemberId, expectedUserId) =>
      businessStaffOnboardingService.activateInvitedMember(
        businessId,
        businessMemberId,
        expectedUserId,
      ),
  };

  // 1. Initialize Identity Module (Auth & Token Service)
  const identityModule = createIdentityModule({
    database: db,
    jwtSecret: config.secret.jwt,
    environment: config.app.environment,
    frontendUrl: config.app.frontendUrl,
    invitationMembershipActivator: invitationActivatorForIdentity,
    brevoConfig: config.brevo,
  });

  // Forwarding adapter: allows Business module routes to enforce RBAC permissions
  // without circular initialization ordering between Business and RBAC modules.
  let rbacRequirePermission: (permissionCode: string) => RequestHandler;
  const requirePermissionForBusiness = (permissionCode: string): RequestHandler => {
    return (req, res, next) => {
      if (!rbacRequirePermission) {
        throw new Error(
          'requirePermission middleware was invoked before rbacModule was initialized',
        );
      }
      return rbacRequirePermission(permissionCode)(req, res, next);
    };
  };

  // 2. Initialize Business Module (Tenant Verification & Staff Onboarding Coordination)
  let ensureOwnerStaffProfileFn: ((businessId: string) => Promise<void>) | undefined;
  const ownerStaffProvisionerForBusiness: IOwnerStaffProvisioner = {
    ensureOwnerStaffProfile: async (businessId: string) => {
      await ensureOwnerStaffProfileFn?.(businessId);
    },
  };

  const businessModule = createBusinessModule({
    database: db,
    authMiddleware: identityModule.authMiddleware,
    requirePermission: requirePermissionForBusiness,
    identityStaffInvitationPort: identityModule.staffInvitationService,
    ownerStaffProvisioner: ownerStaffProvisionerForBusiness,
  });
  businessStaffOnboardingService = businessModule.staffOnboardingService;

  // Forwarding adapters: Break circular initialization dependencies across modules
  let branchQueryService: IBranchQueryService;
  const branchValidatorForRbac: IBranchValidator = {
    isBranchInBusiness: (businessId, branchId) =>
      branchQueryService.isBranchInBusiness(businessId, branchId),
  };

  let staffQueryService: IStaffQueryService;
  const staffBranchValidatorForRbac: IStaffBranchAccessValidator = {
    hasStaffBranchAssignment: (businessId, memberId, branchId) =>
      staffQueryService.hasStaffBranchAssignment(businessId, memberId, branchId),
    getAccessibleBranchIdsForMember: (businessId, memberId) =>
      staffQueryService.getAccessibleBranchIdsForMember(businessId, memberId),
  };

  // 3. Initialize RBAC Module (Permission Verification & Branch Context)
  const rbacModule = createRbacModule({
    database: db,
    authMiddleware: identityModule.authMiddleware,
    tenantMiddleware: businessModule.tenantMiddleware,
    branchValidator: branchValidatorForRbac,
    staffBranchValidator: staffBranchValidatorForRbac,
  });
  rbacRequirePermission = rbacModule.requirePermission;

  // 4. Initialize Branch Module (Branch Lifecycle & Opening Hours)
  const branchModule = createBranchModule({
    database: db,
    authMiddleware: identityModule.authMiddleware,
    tenantMiddleware: businessModule.tenantMiddleware,
    requirePermission: rbacModule.requirePermission,
    branchAccessFilter: rbacModule.branchAccessService,
  });
  //Binding Moment : // We assign the real service to the variable we declared above.
  branchQueryService = branchModule.branchQueryService;

  // 5. Initialize Service Module (Service Catalog)
  const serviceModule = createServiceModule({
    database: db,
    authMiddleware: identityModule.authMiddleware,
    tenantMiddleware: businessModule.tenantMiddleware,
    requirePermission: rbacModule.requirePermission,
    branchValidator: branchModule.branchQueryService,
  });

  // 6. Initialize Staff Module (Staff Profiles & Schedules)
  const staffModule = createStaffModule({
    database: db,
    authMiddleware: identityModule.authMiddleware,
    tenantMiddleware: businessModule.tenantMiddleware,
    requirePermission: rbacModule.requirePermission,
    requireBranchContext: rbacModule.requireBranchContext,
    branchValidator: branchModule.branchQueryService,
    serviceValidator: serviceModule.serviceQueryService,
    businessMemberValidator: businessModule.businessQueryService,
    staffOnboardingService: businessModule.staffOnboardingService,
  });
  staffQueryService = staffModule.staffQueryService;
  ensureOwnerStaffProfileFn = (businessId: string) =>
    staffModule.useCases.getStaffMembersUseCase.ensureOwnerStaffProfile(businessId);

  // 7. Initialize Customer Module (CRM, Notes, Tags & Favorites)
  // Cross-module validation delegates strictly to the provider modules' own
  // validation/query services (structural typing satisfies the narrow ports).
  const customerModule = createCustomerModule({
    database: db,
    authMiddleware: identityModule.authMiddleware,
    tenantMiddleware: businessModule.tenantMiddleware,
    requirePermission: rbacModule.requirePermission,
    businessValidator: businessModule.businessQueryService,
    staffValidator: staffModule.staffQueryService,
  });

  // 8. Initialize Appointment Module (Booking Engine & Allocations)
  const appointmentModule = createAppointmentModule({
    database: db,
    authMiddleware: identityModule.authMiddleware,
    tenantMiddleware: businessModule.tenantMiddleware,
    requirePermission: rbacModule.requirePermission,
    requireBranchContext: rbacModule.requireBranchContext,
    branchValidator: branchModule.branchQueryService,
    businessMemberValidator: businessModule.businessQueryService,
    customerValidator: customerModule.customerQueryService,
    serviceValidator: serviceModule.serviceQueryService,
    staffValidator: staffModule.staffQueryService,
  });

  // 9. Initialize Payment Module (Cash MVP)
  // Cross-module appointment data flows through appointmentModule.paymentService,
  // which structurally satisfies the payment module's narrow consumer port. No
  // payment SQL ever touches appointment tables.
  const paymentModule = createPaymentModule({
    database: db,
    authMiddleware: identityModule.authMiddleware,
    tenantMiddleware: businessModule.tenantMiddleware,
    requirePermission: rbacModule.requirePermission,
    requireBranchContext: rbacModule.requireBranchContext,
    appointmentService: appointmentModule.paymentService,
    businessMemberValidator: businessModule.businessQueryService,
  });

  const optionalAuthMiddleware = createOptionalAuthMiddleware(identityModule.tokenService);
  const marketPlaceModule = createMarketplaceModule({
    optionalAuth: optionalAuthMiddleware,
    database: db,
  });

  // 9. Mount Module Routers onto API Pipeline (/api/v1)
  const v1Router = Router();

  // SECURITY: Named `:businessId` (not `:id`) across all nested routers to enforce
  // automatic tenant IDOR verification via `getTenantContext` in controllers.
  v1Router.use('/auth', identityModule.authRouter);
  v1Router.use('/businesses', businessModule.businessRouter);
  v1Router.use('/businesses', rbacModule.rbacRouter);
  v1Router.use('/businesses/:businessId/branches', branchModule.branchRouter);
  v1Router.use('/businesses/:businessId/staff', staffModule.staffRouter);
  v1Router.use('/businesses/:businessId', serviceModule.serviceRouter);
  v1Router.use('/businesses/:businessId/customers', customerModule.customerRouter);
  v1Router.use('/businesses/:businessId/customer-tags', customerModule.customerTagRouter);
  v1Router.use('/businesses/:businessId/appointments', appointmentModule.appointmentRouter);
  v1Router.use('/businesses/:businessId/payments', paymentModule.paymentRouter);
  // Appointment-scoped payment flows (capture + per-appointment payment view).
  v1Router.use(
    '/businesses/:businessId/appointments/:appointmentId',
    paymentModule.appointmentPaymentRouter,
  );
  v1Router.use('/favorites', customerModule.favoriteRouter);
  v1Router.use('/marketplace', marketplaceRateLimiter, marketPlaceModule.marketplaceRouter);

  app.use('/api/v1', v1Router);
}
