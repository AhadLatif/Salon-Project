import { createAppointmentModule } from '@salon/appointment';
import {
  createBranchModule,
  type IBranchAppointmentGuardPort,
  type IBranchQueryService,
} from '@salon/branch';
import {
  createBusinessModule,
  type IBusinessStaffOnboardingService,
  type IOwnerStaffProvisioner,
} from '@salon/business';
import { config } from '@salon/config';
import { createCustomerModule } from '@salon/customer';
import { db } from '@salon/database';
import { GeoapifyAdapter } from '@salon/geocoding';
import { createIdentityModule, type IInvitationMembershipActivator } from '@salon/identity';
import { logger } from '@salon/logger';
import { createMarketplaceModule } from '@salon/marketplace';
import {
  createMediaModule,
  createMediaStorage,
  createUploadImageMiddleware,
  type MediaQueryService,
} from '@salon/media';
import { createPaymentModule } from '@salon/payment';
import {
  createRbacModule,
  type IBranchValidator,
  type IStaffBranchAccessValidator,
} from '@salon/rbac';
import { createReviewModule } from '@salon/review';
import { createServiceModule } from '@salon/service';
import { createStaffModule, type IStaffQueryService } from '@salon/staff';
import type { Express, RequestHandler } from 'express';
import { Router } from 'express';
import { addressSuggestionsRateLimiter } from '../middlewares/address-suggestions-rate-limiter.js';
import {
  marketplaceBookingRateLimiter,
  marketplacePlaceIpRateLimiter,
  marketplaceRateLimiter,
} from '../middlewares/marketplace-rate-limiter.js';
import { mediaUploadRateLimiter } from '../middlewares/media-upload-rate-limiter.js';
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
  const geocoding = new GeoapifyAdapter(config.geocoding.apiKey);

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

  // Forwarding adapter: allows Identity and Business (initialized before RBAC/Media)
  // to delegate personal/tenant media operations to MediaQueryService once initialized.
  let mediaQueryService: MediaQueryService;
  const mediaPortForEarlyModules = {
    assertTenantMediaAvailable: (businessId: string, mediaId: string) =>
      mediaQueryService.assertTenantMediaAvailable(businessId, mediaId),
    getTenantMediaByIds: (businessId: string, mediaIds: string[]) =>
      mediaQueryService.getTenantMediaByIds(businessId, mediaIds),
    uploadPersonalImage: (input: {
      userId: string;
      buffer: Buffer;
      originalFilename?: string | undefined;
    }) => mediaQueryService.uploadPersonalImage(input),
    deletePersonalImage: (userId: string, mediaId: string) =>
      mediaQueryService.deletePersonalImage(userId, mediaId),
  };

  // 1. Initialize Identity Module (Auth & Token Service)
  const identityModule = createIdentityModule({
    database: db,
    jwtSecret: config.secret.jwt,
    environment: config.app.environment,
    frontendUrl: config.app.frontendUrl,
    invitationMembershipActivator: invitationActivatorForIdentity,
    brevoConfig: config.brevo,
    avatarMediaPort: mediaPortForEarlyModules,
    avatarUploadMiddleware: createUploadImageMiddleware(config.storage.maxFileSizeBytes),
    avatarUploadRateLimiter: mediaUploadRateLimiter,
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
    mediaPort: mediaPortForEarlyModules,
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

  // 3b. Initialize Media Module (Tenant & Personal Asset Storage Lifecycle)
  const mediaStorage = createMediaStorage(config.storage);
  const mediaModule = createMediaModule({
    database: db,
    storage: mediaStorage,
    authMiddleware: identityModule.authMiddleware,
    tenantMiddleware: businessModule.tenantMiddleware,
    requirePermission: rbacModule.requirePermission,
    uploadRateLimiter: mediaUploadRateLimiter,
    maxFileSizeBytes: config.storage.maxFileSizeBytes,
    logger,
  });
  mediaQueryService = mediaModule.mediaQueryService;

  // 4. Initialize Branch Module (Branch Lifecycle & Opening Hours)
  let hasActiveUpcomingAppointmentsFn:
    | ((businessId: string, branchId: string) => Promise<boolean>)
    | undefined;
  const branchAppointmentGuard: IBranchAppointmentGuardPort = {
    hasActiveUpcomingAppointments: async (businessId, branchId) =>
      (await hasActiveUpcomingAppointmentsFn?.(businessId, branchId)) ?? false,
  };

  const branchModule = createBranchModule({
    addressLookup: geocoding,
    authorizeAddressLookup: rbacModule.requirePermission({
      anyOf: ['branch.create', 'branch.update'],
    }),
    addressLookupLimiter: addressSuggestionsRateLimiter,
    database: db,
    authMiddleware: identityModule.authMiddleware,
    tenantMiddleware: businessModule.tenantMiddleware,
    requirePermission: rbacModule.requirePermission,
    branchAccessFilter: rbacModule.branchAccessService,
    appointmentGuard: branchAppointmentGuard,
    mediaPort: mediaModule.mediaQueryService,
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
    mediaPort: mediaModule.mediaQueryService,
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
    mediaPort: mediaModule.mediaQueryService,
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
    verifiedEmailOwner: {
      async ownsVerifiedEmail(userId, email) {
        const user = await identityModule.userRepository.findById(userId);
        return Boolean(user?.emailVerifiedAt && user.primaryEmail.trim().toLowerCase() === email);
      },
    },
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
    customerProvisioner: customerModule.useCases.getOrCreateCustomerForUserUseCase,
  });
  hasActiveUpcomingAppointmentsFn = (businessId, branchId) =>
    appointmentModule.branchAppointmentGuard.hasActiveUpcomingAppointments(businessId, branchId);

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

  // 10. Initialize Appointment Booking Adapter (public availability + booking).
  const appointmentBookingService = appointmentModule.appointmentBookingService;

  // M7: public availability + booking (CONVERSION / BOOKING CHANNELS).
  const marketPlaceModule = createMarketplaceModule({
    authMiddleware: identityModule.authMiddleware,
    optionalAuth: optionalAuthMiddleware,
    appointmentBookingPort: appointmentBookingService,
    database: db,
    discoveryRateLimiter: marketplaceRateLimiter,
    bookingRateLimiter: marketplaceBookingRateLimiter,
    mediaUrlResolver: mediaModule.mediaQueryService,
    places: {
      lookup: geocoding,
      rateLimiter: marketplacePlaceIpRateLimiter,
    },
  });

  const reviewModule = createReviewModule({
    database: db,
    publicBranches: marketPlaceModule.publicBranches,
    staffNames: staffModule.staffQueryService,
    reviewAccess: rbacModule.rbacQueryService,
    tenantMiddleware: businessModule.tenantMiddleware,
    requirePermission: rbacModule.requirePermission,
    requireBranchContext: rbacModule.requireBranchContext,
    optionalAuth: optionalAuthMiddleware,
    discoveryRateLimiter: marketplaceRateLimiter,
    authMiddleware: identityModule.authMiddleware,
    appointmentQueryPort: appointmentModule.reviewService,
    customerQueryPort: customerModule.customerQueryService,
    businessMembershipChecker: businessModule.businessQueryService,
  });

  // 11. Mount Module Routers onto API Pipeline (/api/v1)
  const v1Router = Router();

  // SECURITY: Named `:businessId` (not `:id`) across all nested routers to enforce
  // automatic tenant IDOR verification via `getTenantContext` in controllers.
  v1Router.use('/auth', identityModule.authRouter);
  v1Router.use('/businesses', businessModule.businessRouter);
  v1Router.use('/businesses', rbacModule.rbacRouter);
  v1Router.use('/businesses/:businessId/branches', branchModule.branchRouter);
  v1Router.use('/onboarding/location', branchModule.onboardingLocationRouter);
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
  v1Router.use('/businesses/:businessId/reviews', reviewModule.salonReviewRouter);
  v1Router.use('/businesses/:businessId/media', mediaModule.mediaRouter);
  v1Router.use('/reviews', reviewModule.reviewRouter);
  v1Router.use('/favorites', customerModule.favoriteRouter);
  v1Router.use('/marketplace/public', reviewModule.publicReviewRouter);
  v1Router.use('/marketplace', marketPlaceModule.marketplaceRouter);

  app.use('/api/v1', v1Router);
}
