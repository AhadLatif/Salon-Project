import type { db } from '@salon/database';
import { type RequestHandler, Router } from 'express';
import { AuthController } from './api/controllers/auth.controller.js';
import {
  buildClearedRefreshCookieOptions,
  buildRefreshCookieOptions,
  type RuntimeEnvironment,
} from './api/cookies/refresh-cookie.js';
import { createAuthMiddleware } from './api/middlewares/auth.middleware.js';
import {
  createFailClosedMiddleware,
  createRequireConfiguredDependencyMiddleware,
} from './api/middlewares/avatar-upload-guard.middleware.js';
import type { IEmailService } from './application/ports/email-service.port.js';
import type { IInvitationMembershipActivator } from './application/ports/invitation-membership-activator.port.js';
import type { ITokenVerifier } from './application/ports/token-service.port.js';
import type { IUserAvatarMediaPort } from './application/ports/user-avatar-media.port.js';
import type { IUserRepository } from './application/ports/user-repository.port.js';
import {
  IdentityStaffInvitationService,
  type IIdentityStaffInvitationService,
} from './application/services/identity-staff-invitation.service.js';
import { AcceptStaffInvitationUseCase } from './application/use-cases/accept-staff-invitation.use-case.js';
import { ChangePasswordUseCase } from './application/use-cases/change-password.use-case.js';
import { CheckEmailUseCase } from './application/use-cases/check-email.use-case.js';
import { GetCurrentUserUseCase } from './application/use-cases/get-current-user.use-case.js';
import { InspectStaffInvitationUseCase } from './application/use-cases/inspect-staff-invitation.use-case.js';
import { LoginUseCase } from './application/use-cases/login.use-case.js';
import { LogoutUseCase } from './application/use-cases/logout.use-case.js';
import { RefreshTokenUseCase } from './application/use-cases/refresh-token.use-case.js';
import { RegisterUserUseCase } from './application/use-cases/register-user.use-case.js';
import { RemoveUserAvatarUseCase } from './application/use-cases/remove-user-avatar.use-case.js';
import { SendVerificationOtpUseCase } from './application/use-cases/send-verification-otp.use-case.js';
import { UpdateProfileUseCase } from './application/use-cases/update-profile.use-case.js';
import { UploadUserAvatarUseCase } from './application/use-cases/upload-user-avatar.use-case.js';
import { VerifyEmailOtpUseCase } from './application/use-cases/verify-email-otp.use-case.js';
import { SESSION_TTL_MS } from './domain/session-policy.js';
import { InvitationTokenRepository } from './infrastructure/repositories/invitation-token.repository.js';
import { OtpRepository } from './infrastructure/repositories/otp.repository.js';
import { SessionRepository } from './infrastructure/repositories/session.repository.js';
import { UserRepository } from './infrastructure/repositories/user.repository.js';
import { BrevoEmailService } from './infrastructure/services/auth/brevo-email.services.js';
import { ConsoleEmailService } from './infrastructure/services/auth/console-email.service.js';
import { JwtService } from './infrastructure/services/auth/jwt.service.js';
import { BcryptPasswordService } from './infrastructure/services/auth/password.services.js';

// --- 1. EXPORT ALL PORTS, CLASSES & TYPES (For Testing & Extension) ---
export * from './api/controllers/auth.controller.js';
export * from './api/controllers/bearer-token.extractor.js';
export * from './api/cookies/refresh-cookie.js';
export * from './api/docs/identity.openapi.js';
export * from './api/dtos/auth.schema.js';
export * from './api/dtos/change-password.schema.js';
export * from './api/dtos/invitation.schema.js';
export * from './api/dtos/otp.schema.js';
export * from './api/dtos/register-user.schema.js';
export * from './api/dtos/update-profile.schema.js';
export * from './api/middlewares/auth.middleware.js';
export * from './api/middlewares/avatar-upload-guard.middleware.js';
export * from './application/ports/email-service.port.js';
export * from './application/ports/invitation-membership-activator.port.js';
export * from './application/ports/invitation-token-repository.port.js';
export * from './application/ports/otp-repository.port.js';
export * from './application/ports/password-service.port.js';
export * from './application/ports/session-repository.port.js';
export * from './application/ports/token-service.port.js';
export * from './application/ports/user-avatar-media.port.js';
export * from './application/ports/user-repository.port.js';
export * from './application/presenters/auth.presenter.js';
export * from './application/services/identity-staff-invitation.service.js';
export * from './application/use-cases/accept-staff-invitation.use-case.js';
export * from './application/use-cases/change-password.use-case.js';
export * from './application/use-cases/check-email.use-case.js';
export * from './application/use-cases/get-current-user.use-case.js';
export * from './application/use-cases/inspect-staff-invitation.use-case.js';
export * from './application/use-cases/login.use-case.js';
export * from './application/use-cases/logout.use-case.js';
export * from './application/use-cases/refresh-token.use-case.js';
export * from './application/use-cases/register-user.use-case.js';
export * from './application/use-cases/remove-user-avatar.use-case.js';
export * from './application/use-cases/send-verification-otp.use-case.js';
export * from './application/use-cases/update-profile.use-case.js';
export * from './application/use-cases/upload-user-avatar.use-case.js';
export * from './application/use-cases/verify-email-otp.use-case.js';
export * from './domain/entities/session.entity.js';
export * from './domain/entities/user.entity.js';
export * from './domain/policies/user-avatar.policy.js';
export * from './domain/session-policy.js';
export * from './infrastructure/repositories/invitation-token.repository.js';
export * from './infrastructure/repositories/otp.repository.js';
export * from './infrastructure/repositories/session.repository.js';
export * from './infrastructure/repositories/user.repository.js';

// NOTE: `JwtService` is deliberately NOT re-exported. Consumers receive it as `ITokenVerifier`
// (see `IdentityModule.tokenService`), so the concrete implementation and its ability to
// generate/hash tokens stay inside this module.
export * from './infrastructure/services/auth/password.services.js';

// --- 2. DEFINE MODULE DEPENDENCIES CONTRACT ---
export interface IdentityModuleDependencies {
  database: typeof db;
  jwtSecret: string;
  /**
   * Runtime environment, injected by the composition root (`apps/api`) instead of being
   * read from `process.env` here. It drives cookie safety flags (`Secure`) and nothing else.
   */
  environment: RuntimeEnvironment;
  /**
   * Base frontend origin used to build invitation links (e.g. `http://localhost:3001`).
   */
  frontendUrl?: string | undefined;
  /**
   * Narrow consumer port used to activate `'invited'` workspace memberships upon acceptance.
   */
  invitationMembershipActivator?: IInvitationMembershipActivator | undefined;
  /**
   * Narrow consumer port used to store and clean up personal user profile avatars.
   * Structurally satisfied by `@salon/media`'s `MediaQueryService`.
   */
  avatarMediaPort?: IUserAvatarMediaPort | undefined;
  /**
   * Multipart upload middleware for `POST /api/v1/auth/me/avatar`.
   */
  avatarUploadMiddleware?: RequestHandler | undefined;
  /**
   * Dedicated rate limiter middleware for `POST /api/v1/auth/me/avatar`.
   */
  avatarUploadRateLimiter?: RequestHandler | undefined;
  /**
   * Optional pre-constructed email service. If omitted, BrevoEmailService is initialized
   * using brevoConfig (or ConsoleEmailService fallback in dev/test).
   */
  emailService?: IEmailService | undefined;
  brevoConfig?:
    | {
        apiKey?: string | undefined;
        email?: string | undefined;
        name?: string | undefined;
      }
    | undefined;
}

export interface IdentityModule {
  authRouter: Router;
  authMiddleware: ReturnType<typeof createAuthMiddleware>;
  /**
   * Exposed as the narrow verifier port, not the concrete `JwtService`. Callers authenticate;
   * they must not be able to mint or hash tokens. The concrete class is intentionally NOT
   * re-exported from this barrel — instantiate it here, hand out the port.
   */
  tokenService: ITokenVerifier;
  emailService: IEmailService;
  userRepository: IUserRepository;
  staffInvitationService: IIdentityStaffInvitationService;
  useCases: {
    registerUserUseCase: RegisterUserUseCase;
    loginUseCase: LoginUseCase;
    refreshTokenUseCase: RefreshTokenUseCase;
    logoutUseCase: LogoutUseCase;
    getCurrentUserUseCase: GetCurrentUserUseCase;
    checkEmailUseCase: CheckEmailUseCase;
    sendVerificationOtpUseCase: SendVerificationOtpUseCase;
    verifyEmailOtpUseCase: VerifyEmailOtpUseCase;
    inspectStaffInvitationUseCase: InspectStaffInvitationUseCase;
    acceptStaffInvitationUseCase: AcceptStaffInvitationUseCase;
    updateProfileUseCase: UpdateProfileUseCase;
    uploadUserAvatarUseCase: UploadUserAvatarUseCase;
    removeUserAvatarUseCase: RemoveUserAvatarUseCase;
    changePasswordUseCase: ChangePasswordUseCase;
  };
}

const noopMembershipActivator: IInvitationMembershipActivator = {
  async activateInvitedMember() {
    throw new Error('IInvitationMembershipActivator was not wired into createIdentityModule.');
  },
};

const unconfiguredAvatarMediaPort: IUserAvatarMediaPort = {
  async uploadPersonalImage() {
    throw new Error(
      'Security misconfiguration: avatarMediaPort was not wired into createIdentityModule.',
    );
  },
  async deletePersonalImage() {
    throw new Error(
      'Security misconfiguration: avatarMediaPort was not wired into createIdentityModule.',
    );
  },
};

// --- 3. THE MODULE FACTORY (Zero Top-Level Side Effects) ---
export function createIdentityModule(deps: IdentityModuleDependencies): IdentityModule {
  // A. Infrastructure Adapters
  const userRepository = new UserRepository(deps.database);
  const sessionRepository = new SessionRepository(deps.database);
  const otpRepository = new OtpRepository(deps.database);
  const invitationTokenRepository = new InvitationTokenRepository(deps.database);
  const passwordService = new BcryptPasswordService();
  const jwtService = new JwtService(deps.jwtSecret);

  let emailService: IEmailService;
  if (deps.emailService) {
    emailService = deps.emailService;
  } else if (deps.environment !== 'test' && deps.brevoConfig?.apiKey && deps.brevoConfig?.email) {
    emailService = new BrevoEmailService({
      apiKey: deps.brevoConfig.apiKey,
      senderEmail: deps.brevoConfig.email,
      senderName: deps.brevoConfig.name ?? 'Salon Platform',
      environment: deps.environment,
    });
  } else {
    emailService = new ConsoleEmailService();
  }

  const staffInvitationService = new IdentityStaffInvitationService(
    userRepository,
    invitationTokenRepository,
    emailService,
    deps.frontendUrl ?? 'http://localhost:3001',
  );

  // B. Application Use Cases
  const registerUserUseCase = new RegisterUserUseCase(
    userRepository,
    passwordService,
    jwtService,
    sessionRepository,
    emailService,
    otpRepository,
  );
  const loginUseCase = new LoginUseCase(
    userRepository,
    passwordService,
    jwtService,
    sessionRepository,
  );
  const refreshTokenUseCase = new RefreshTokenUseCase(
    sessionRepository,
    jwtService,
    userRepository,
  );
  const logoutUseCase = new LogoutUseCase(sessionRepository, jwtService);
  const getCurrentUserUseCase = new GetCurrentUserUseCase(userRepository);
  const checkEmailUseCase = new CheckEmailUseCase(userRepository);
  const sendVerificationOtpUseCase = new SendVerificationOtpUseCase(
    userRepository,
    otpRepository,
    emailService,
    jwtService,
  );
  const verifyEmailOtpUseCase = new VerifyEmailOtpUseCase(
    userRepository,
    otpRepository,
    jwtService,
  );
  const inspectStaffInvitationUseCase = new InspectStaffInvitationUseCase(
    invitationTokenRepository,
    userRepository,
  );
  const acceptStaffInvitationUseCase = new AcceptStaffInvitationUseCase(
    invitationTokenRepository,
    userRepository,
    passwordService,
    jwtService,
    sessionRepository,
    deps.invitationMembershipActivator ?? noopMembershipActivator,
  );
  const avatarMediaPort = deps.avatarMediaPort ?? unconfiguredAvatarMediaPort;
  const updateProfileUseCase = new UpdateProfileUseCase(userRepository, deps.avatarMediaPort);
  const uploadUserAvatarUseCase = new UploadUserAvatarUseCase(userRepository, avatarMediaPort);
  const removeUserAvatarUseCase = new RemoveUserAvatarUseCase(userRepository, avatarMediaPort);
  const changePasswordUseCase = new ChangePasswordUseCase(
    userRepository,
    passwordService,
    sessionRepository,
  );

  // C. API Controllers & Routers
  const authController = new AuthController({
    registerUserUseCase,
    loginUseCase,
    refreshTokenUseCase,
    logoutUseCase,
    getCurrentUserUseCase,
    checkEmailUseCase,
    sendVerificationOtpUseCase,
    verifyEmailOtpUseCase,
    inspectStaffInvitationUseCase,
    acceptStaffInvitationUseCase,
    updateProfileUseCase,
    uploadUserAvatarUseCase,
    removeUserAvatarUseCase,
    changePasswordUseCase,
    tokenService: jwtService,
    refreshCookieOptions: buildRefreshCookieOptions(deps.environment, SESSION_TTL_MS),
    clearedRefreshCookieOptions: buildClearedRefreshCookieOptions(deps.environment, SESSION_TTL_MS),
  });
  const authMiddleware = createAuthMiddleware(jwtService);
  const avatarMediaGuard = createRequireConfiguredDependencyMiddleware(
    Boolean(deps.avatarMediaPort),
    'avatarMediaPort',
  );
  const avatarUploadRateLimiter = createFailClosedMiddleware(
    deps.avatarUploadRateLimiter,
    'avatarUploadRateLimiter',
  );
  const avatarUploadMiddleware = createFailClosedMiddleware(
    deps.avatarUploadMiddleware,
    'avatarUploadMiddleware',
  );
  const authRouter = Router();

  authRouter.post('/register', authController.register);
  authRouter.post('/login', authController.login);
  authRouter.post('/refresh', authController.refresh);
  authRouter.post('/logout', authController.logout);
  authRouter.get('/me', authMiddleware, authController.me);
  authRouter.patch('/me', authMiddleware, authController.updateProfile);
  authRouter.post(
    '/me/avatar',
    authMiddleware,
    avatarMediaGuard,
    avatarUploadRateLimiter,
    avatarUploadMiddleware,
    authController.uploadAvatar,
  );
  authRouter.delete('/me/avatar', authMiddleware, avatarMediaGuard, authController.removeAvatar);
  authRouter.post('/change-password', authMiddleware, authController.changePassword);
  authRouter.post('/check-email', authController.checkEmail);
  authRouter.post('/request-otp', authController.requestVerificationOtp);
  authRouter.post('/verify-otp', authController.verifyEmail);
  authRouter.get('/invitations/inspect', authController.inspectInvitation);
  authRouter.post('/invitations/accept', authController.acceptInvitation);

  return {
    authRouter,
    authMiddleware,
    tokenService: jwtService,
    emailService,
    userRepository,
    staffInvitationService,
    useCases: {
      registerUserUseCase,
      loginUseCase,
      refreshTokenUseCase,
      logoutUseCase,
      getCurrentUserUseCase,
      checkEmailUseCase,
      sendVerificationOtpUseCase,
      verifyEmailOtpUseCase,
      inspectStaffInvitationUseCase,
      acceptStaffInvitationUseCase,
      updateProfileUseCase,
      uploadUserAvatarUseCase,
      removeUserAvatarUseCase,
      changePasswordUseCase,
    },
  };
}
