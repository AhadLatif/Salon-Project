import {
  respondOk,
  UnauthorizedError,
  ValidationError,
  validateBody,
  validateQuery,
} from '@salon/shared';
import type { CookieOptions, NextFunction, Request, Response } from 'express';
import type { ITokenService } from '../../application/ports/token-service.port.js';
import {
  toAuthUserResponse,
  toUserAvatarResponse,
} from '../../application/presenters/auth.presenter.js';
import type { AcceptStaffInvitationUseCase } from '../../application/use-cases/accept-staff-invitation.use-case.js';
import type { ChangePasswordUseCase } from '../../application/use-cases/change-password.use-case.js';
import type { CheckEmailUseCase } from '../../application/use-cases/check-email.use-case.js';
import type { GetCurrentUserUseCase } from '../../application/use-cases/get-current-user.use-case.js';
import type { InspectStaffInvitationUseCase } from '../../application/use-cases/inspect-staff-invitation.use-case.js';
import type { LoginUseCase } from '../../application/use-cases/login.use-case.js';
import type { LogoutUseCase } from '../../application/use-cases/logout.use-case.js';
import type { RefreshTokenUseCase } from '../../application/use-cases/refresh-token.use-case.js';
import type { RegisterUserUseCase } from '../../application/use-cases/register-user.use-case.js';
import type { RemoveUserAvatarUseCase } from '../../application/use-cases/remove-user-avatar.use-case.js';
import type { SendVerificationOtpUseCase } from '../../application/use-cases/send-verification-otp.use-case.js';
import type { UpdateProfileUseCase } from '../../application/use-cases/update-profile.use-case.js';
import type { UploadUserAvatarUseCase } from '../../application/use-cases/upload-user-avatar.use-case.js';
import type { VerifyEmailOtpUseCase } from '../../application/use-cases/verify-email-otp.use-case.js';
import { REFRESH_COOKIE_NAME } from '../cookies/refresh-cookie.js';
import { loginSchema, refreshTokenSchema } from '../dtos/auth.schema.js';
import { changePasswordSchema } from '../dtos/change-password.schema.js';
import { acceptInvitationSchema, inspectInvitationQuerySchema } from '../dtos/invitation.schema.js';
import { checkEmailSchema, requestOtpSchema, verifyOtpSchema } from '../dtos/otp.schema.js';
import { registerUserSchema } from '../dtos/register-user.schema.js';
import { updateProfileSchema } from '../dtos/update-profile.schema.js';
import { tryResolveAuthenticatedUser } from './bearer-token.extractor.js';

/**
 * Cookie attributes are injected rather than read from `process.env` here, for two reasons:
 *  1. `process.env` inside a module makes behaviour untestable (you cannot simulate
 *     production cookie flags in a test without mutating global state), and
 *  2. the cookie contract is derived once at wiring time (see `createIdentityModule`), so
 *     there is exactly one place that decides how sessions are stored in the browser.
 */
export interface AuthControllerDependencies {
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
  tokenService: ITokenService;
  /** Attributes used when ISSUING the refresh cookie. */
  refreshCookieOptions: CookieOptions;
  /** Attributes used when CLEARING it (must match, minus `maxAge`). */
  clearedRefreshCookieOptions: CookieOptions;
}

/**
 * Auth Controller handles HTTP endpoints for the hybrid session model:
 * - Access token: returned in JSON body for short-lived, in-memory client usage.
 * - Refresh token: delivered exclusively in an HttpOnly cookie to mitigate XSS risk.
 */
export class AuthController {
  constructor(private readonly deps: AuthControllerDependencies) {}

  /**
   * Resolves the refresh token presented by the caller: prefers HttpOnly cookie, falls back to body.
   *
   * Non-browser native clients deliver tokens via body payload from secure device storage.
   * Returns null if missing or invalid so the caller can trigger 401 Unauthorized.
   */
  private readRefreshToken(req: Request): string | null {
    const fromCookie = req.cookies?.[REFRESH_COOKIE_NAME];
    if (typeof fromCookie === 'string' && fromCookie.length > 0) {
      return fromCookie;
    }

    const parsedBody = refreshTokenSchema.safeParse(req.body);
    return parsedBody.success ? parsedBody.data.refreshToken : null;
  }

  /**
   * Registers a new platform user and issues an initial JWT session pair.
   *
   * @http POST /api/v1/auth/register
   * @body
   *   - firstName: string (1-100 chars)
   *   - lastName: string (1-100 chars)
   *   - email: string (valid email)
   *   - password: string (min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special char)
   *
   * @flow
   *   Client -> httpLoggerMiddleware -> express.json()
   *          -> AuthController.register
   *          -> validateBody(registerUserSchema)
   *          -> RegisterUserUseCase.execute
   *          -> UserRepository.createWithEmailAuth (transactional, checks email collision)
   *          -> JwtService.generateAccessToken / generateRefreshToken
   *          -> SessionRepository.create
   *
   * @returns 201 Created { success: true, data: { user: { id, email, fullName }, tokens: { accessToken } }, error: null, meta: {} }
   *          plus `Set-Cookie: salon_refresh_token=...` (HttpOnly).
   *          NOTE: the response body deliberately contains NO refresh token.
   * @throws 400 Bad Request (Validation failed)
   * @throws 409 Conflict (User with this email already exists)
   */
  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { firstName, lastName, email, password } = validateBody(
        registerUserSchema,
        req.body,
        'Invalid registration data',
      );

      const result = await this.deps.registerUserUseCase.execute({
        firstName,
        lastName,
        email,
        passwordPlainText: password,
      });

      // 1. Hand the refresh token to the browser as an HttpOnly cookie (never in the body).
      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, this.deps.refreshCookieOptions);

      // 2. Return only the access token — the client keeps it in memory.
      respondOk(res, 201, {
        user: toAuthUserResponse(result.user),
        tokens: {
          accessToken: result.accessToken,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Authenticates user credentials and creates a stateful session.
   *
   * @http POST /api/v1/auth/login
   * @body
   *   - email: string
   *   - password: string
   *   - deviceName?: string
   *   - deviceType?: 'desktop' | 'mobile' | 'tablet' | 'unknown'
   *
   * @flow
   *   Client -> httpLoggerMiddleware -> express.json()
   *          -> AuthController.login
   *          -> validateBody(loginSchema)
   *          -> LoginUseCase.execute (extracts IP & User-Agent from req)
   *          -> UserRepository.findByEmail
   *          -> BcryptService.compare (constant-time verification)
   *          -> SessionRepository.createSession
   *
   * @returns 200 OK { success: true, data: { user: { id, email, fullName }, tokens: { accessToken } }, error: null, meta: {} }
   *          plus `Set-Cookie: salon_refresh_token=...` (HttpOnly).
   * @throws 400 Bad Request (Malformed request body)
   * @throws 401 Unauthorized (Invalid email or password)
   */
  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email, password, deviceName, deviceType } = validateBody(
        loginSchema,
        req.body,
        'Invalid login data',
      );

      const result = await this.deps.loginUseCase.execute({
        email,
        passwordPlainText: password,
        deviceName,
        deviceType,
        // IP and User-Agent are read from the HTTP request, never from the body: they are
        // properties of the connection and the client could otherwise forge the audit trail.
        userAgent: req.get('user-agent'),
        ip: req.ip,
      });

      // 1. Hand the refresh token to the browser as an HttpOnly cookie (never in the body).
      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, this.deps.refreshCookieOptions);

      // 2. Return only the access token — the client keeps it in memory.
      respondOk(res, 200, {
        user: toAuthUserResponse(result.user),
        tokens: {
          accessToken: result.accessToken,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Rotates the refresh token using atomic Compare-And-Swap (CAS).
   *
   * @http POST /api/v1/auth/refresh
   * @cookies
   *   - salon_refresh_token: string (HttpOnly, Path=/api/v1/auth)
   * @body (optional)
   *   - refreshToken: string — only for non-browser clients; the cookie wins if both are sent.
   *
   * @flow
   *   Client -> AuthController.refresh
   *          -> readRefreshToken (cookie, else validated body)
   *          -> RefreshTokenUseCase.execute
   *          -> SessionRepository.findByTokenHash (detects replay of a rotated token)
   *          -> SessionRepository.rotateRefreshToken (atomic CAS)
   *
   * @returns 200 OK { success: true, data: { tokens: { accessToken } }, error: null, meta: {} }
   *          plus `Set-Cookie: salon_refresh_token=<new token>` (HttpOnly).
   *          NOTE: the rotated refresh token is returned ONLY in the cookie.
   * @throws 401 Unauthorized (Missing, expired, revoked, or reused refresh token)
   */
  refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 1. Resolve the presented token (cookie first, then body for native clients).
      const refreshToken = this.readRefreshToken(req);

      // 2. No token at all is an authentication failure, not a malformed request.
      if (!refreshToken) {
        throw new UnauthorizedError('Refresh token is required');
      }

      // 3. Rotate in the database via atomic CAS (also detects reuse).
      const result = await this.deps.refreshTokenUseCase.execute({ refreshToken });

      // 4. Send the NEW refresh token back in the same HttpOnly cookie slot, so the browser
      //    silently replaces the old value and the client never has to handle the token.
      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, this.deps.refreshCookieOptions);

      // 5. Return the new access token in JSON (the client stores it in memory).
      respondOk(res, 200, {
        tokens: {
          accessToken: result.accessToken,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Ends the current session and clears the refresh cookie.
   *
   * @http POST /api/v1/auth/logout
   * @cookies
   *   - salon_refresh_token: string (HttpOnly)
   * @body (optional)
   *   - refreshToken: string — only for non-browser clients; the cookie wins if both are sent.
   *
   * @flow
   *   Client -> AuthController.logout
   *          -> readRefreshToken (cookie, else validated body)
   *          -> LogoutUseCase.execute (revokes the CURRENT session only)
   *          -> res.clearCookie
   *
   * @returns 200 OK { success: true, data: null, error: null, meta: {} } — always, even when nothing was
   *          revoked, so the client can always reach a "signed out" state without retry logic.
   */
  logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 1. Resolve the presented token; a missing token is NOT an error here (see @returns).
      const refreshToken = this.readRefreshToken(req);

      // 2. Revoke server-side if we can identify the session. The use case refuses to revoke
      //    from an already-rotated (stale) token, so a stale cookie cannot kill a live session.
      if (refreshToken) {
        await this.deps.logoutUseCase.execute({ refreshToken });
      }

      // 3. Always clear the cookie, even if the token was missing/invalid: leaving it in the
      //    browser would keep sending a credential the server has already rejected.
      res.clearCookie(REFRESH_COOKIE_NAME, this.deps.clearedRefreshCookieOptions);

      respondOk(res, 200, null);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Returns the authenticated user's profile.
   *
   * @http GET /api/v1/auth/me
   * @headers
   *   - Authorization: Bearer <accessToken>
   *
   * @flow
   *   Client -> authMiddleware (verifies JWT & attaches req.user)
   *          -> AuthController.me
   *          -> GetCurrentUserUseCase.execute -> UserRepository.findById
   *
   * @returns 200 OK { success: true, data: { user: { id, email, fullName } }, error: null, meta: {} }
   *          — the SAME presenter shape as register/login, so a client that restores its session
   *          via `/auth/refresh` holds an identical `user` object to one that just logged in.
   * @throws 401 Unauthorized (Missing/expired Bearer token, or the account no longer exists)
   */
  me = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // authMiddleware guarantees req.user on this route; the guard keeps the type honest
      // instead of asserting it away with `!`.
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const user = await this.deps.getCurrentUserUseCase.execute({ userId: req.user.userId });

      respondOk(res, 200, {
        user: toAuthUserResponse(user),
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Extracts a Multer-buffered uploaded file from `req.file` without depending on `@types/multer`.
   */
  private readUploadedAvatarFile(req: Request): { buffer: Buffer; originalname?: string } | null {
    const candidate = (req as { file?: unknown }).file;
    if (typeof candidate !== 'object' || candidate === null) {
      return null;
    }
    const record = candidate as { buffer?: unknown; originalname?: unknown };
    if (!Buffer.isBuffer(record.buffer)) {
      return null;
    }
    return {
      buffer: record.buffer,
      ...(typeof record.originalname === 'string' ? { originalname: record.originalname } : {}),
    };
  }

  /**
   * Updates the authenticated user's personal profile (first name, last name, phone, or clearing avatar).
   *
   * @http PATCH /api/v1/auth/me
   * @headers
   *   - Authorization: Bearer <accessToken>
   * @body
   *   - firstName: string (1-100 chars)
   *   - lastName: string (1-100 chars)
   *   - phone?: string | null
   *   - avatarUrl?: null (only null is accepted; use POST /api/v1/auth/me/avatar to upload)
   *
   * @flow
   *   Client -> authMiddleware -> AuthController.updateProfile
   *          -> validateBody(updateProfileSchema)
   *          -> UpdateProfileUseCase.execute
   *          -> UserRepository.updateProfile
   *
   * @returns 200 OK { success: true, data: { user: AuthUserResponse }, error: null, meta: {} }
   * @throws 400 Bad Request (Validation failed)
   * @throws 401 Unauthorized (Missing or invalid access token)
   * @throws 404 Not Found (User record not found)
   */
  updateProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const input = validateBody(updateProfileSchema, req.body, 'Invalid profile update data');
      const updatedUser = await this.deps.updateProfileUseCase.execute({
        userId: req.user.userId,
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone,
        avatarUrl: input.avatarUrl,
      });

      respondOk(res, 200, {
        user: toAuthUserResponse(updatedUser),
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Uploads and sets a personal profile avatar for the authenticated user.
   *
   * @http POST /api/v1/auth/me/avatar
   * @headers
   *   - Authorization: Bearer <accessToken>
   * @body multipart/form-data (field: `file`)
   *
   * @returns 200 OK { success: true, data: { user: AuthUserResponse, avatar: UserAvatarResponse }, error: null, meta: {} }
   * @throws 400 Bad Request (Missing, oversized, or invalid image file)
   * @throws 401 Unauthorized (Missing or invalid access token)
   * @throws 404 Not Found (User record not found)
   * @throws 429 Too Many Requests (Upload rate limit exceeded)
   * @throws 503 Service Unavailable (Storage provider temporarily unavailable)
   */
  uploadAvatar = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const file = this.readUploadedAvatarFile(req);
      if (!file) {
        throw new ValidationError('Image file is required under the "file" field.', {
          file: 'A JPEG, PNG, or WebP image file is required.',
        });
      }

      const result = await this.deps.uploadUserAvatarUseCase.execute({
        userId: req.user.userId,
        buffer: file.buffer,
        originalFilename: file.originalname,
      });

      respondOk(res, 200, {
        user: toAuthUserResponse(result.user),
        avatar: toUserAvatarResponse(result.avatar),
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Removes the authenticated user's profile avatar and cleans up any previously managed asset.
   *
   * @http DELETE /api/v1/auth/me/avatar
   * @headers
   *   - Authorization: Bearer <accessToken>
   *
   * @returns 200 OK { success: true, data: { user: AuthUserResponse }, error: null, meta: {} }
   * @throws 401 Unauthorized (Missing or invalid access token)
   * @throws 404 Not Found (User record not found)
   */
  removeAvatar = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const updatedUser = await this.deps.removeUserAvatarUseCase.execute({
        userId: req.user.userId,
      });

      respondOk(res, 200, {
        user: toAuthUserResponse(updatedUser),
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Changes the authenticated user's account password.
   *
   * @http POST /api/v1/auth/change-password
   * @headers
   *   - Authorization: Bearer <accessToken>
   * @body
   *   - currentPassword: string
   *   - newPassword: string
   *
   * @flow
   *   Client -> authMiddleware -> AuthController.changePassword
   *          -> changePasswordSchema.parse
   *          -> ChangePasswordUseCase.execute
   *          -> PasswordService.compare(currentPassword, hash)
   *          -> PasswordService.hash(newPassword)
   *          -> UserRepository.updatePassword
   *
   * @returns 200 OK { success: true, data: { message: string }, error: null, meta: {} }
   * @throws 400 Bad Request (Validation failed)
   * @throws 401 Unauthorized (Invalid current password or unauthenticated caller)
   */
  changePassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const input = changePasswordSchema.parse(req.body);
      await this.deps.changePasswordUseCase.execute({
        userId: req.user.userId,
        currentPassword: input.currentPassword,
        newPassword: input.newPassword,
      });

      respondOk(res, 200, {
        message: 'Password updated successfully',
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Checks if an email is already associated with an existing platform user.
   *
   * @http POST /api/v1/auth/check-email
   * @body
   *   - email: string
   *
   * @flow
   *   Client -> AuthController.checkEmail
   *          -> validateBody(checkEmailSchema)
   *          -> CheckEmailUseCase.execute
   *          -> UserRepository.findByEmail
   *
   * @returns 200 OK { success: true, data: { exists: boolean }, error: null, meta: {} }
   * @throws 400 Bad Request (Invalid email format)
   */
  checkEmail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email } = validateBody(checkEmailSchema, req.body, 'Invalid email payload');
      const result = await this.deps.checkEmailUseCase.execute({ email });
      respondOk(res, 200, result);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Generates and dispatches a 6-digit email verification OTP.
   *
   * @http POST /api/v1/auth/request-otp
   * @body
   *   - email: string
   *
   * @flow
   *   Client -> AuthController.requestVerificationOtp
   *          -> validateBody(requestOtpSchema)
   *          -> SendVerificationOtpUseCase.execute
   *          -> OtpRepository.create / TokenService.signSignupToken
   *          -> EmailService.sendVerificationOtp
   *
   * @returns 200 OK { success: true, data: { message: string, signupToken?: string }, error: null, meta: {} }
   * @throws 400 Bad Request (Invalid email address)
   */
  requestVerificationOtp = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { email } = validateBody(requestOtpSchema, req.body, 'Invalid email payload');
      const result = await this.deps.sendVerificationOtpUseCase.execute({ email });
      const responseData: { message: string; signupToken?: string } = {
        message: result.message,
      };
      if (result.signupToken) {
        responseData.signupToken = result.signupToken;
      }
      respondOk(res, 200, responseData);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Verifies a 6-digit OTP code and confirms email ownership.
   *
   * @http POST /api/v1/auth/verify-otp
   * @body
   *   - email: string
   *   - code: string (6 digits)
   *   - signupToken?: string
   *
   * @flow
   *   Client -> AuthController.verifyEmail
   *          -> validateBody(verifyOtpSchema)
   *          -> VerifyEmailOtpUseCase.execute
   *          -> OtpRepository.findActiveByHash / TokenService.verifySignupToken
   *          -> UserRepository.markEmailVerified
   *
   * @returns 200 OK { success: true, data: { user?: AuthUserResponse, emailVerified: true }, error: null, meta: {} }
   * @throws 400 Bad Request (Invalid or expired OTP)
   */
  verifyEmail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email, code, signupToken } = validateBody(
        verifyOtpSchema,
        req.body,
        'Invalid verification code payload',
      );
      const command = {
        email,
        code,
        ...(signupToken ? { signupToken } : {}),
      };
      const result = await this.deps.verifyEmailOtpUseCase.execute(command);
      const responseData: { user?: ReturnType<typeof toAuthUserResponse>; emailVerified: boolean } =
        {
          emailVerified: result.emailVerified,
        };
      if (result.user) {
        responseData.user = toAuthUserResponse(result.user);
      }
      respondOk(res, 200, responseData);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Validates an unconsumed team invitation token and retrieves invitation preview details.
   *
   * @http GET /api/v1/auth/invitations/inspect
   * @query
   *   - token: string (hex/uuid token)
   *
   * @flow
   *   Client -> AuthController.inspectInvitation
   *          -> validateQuery(inspectInvitationQuerySchema)
   *          -> InspectStaffInvitationUseCase.execute
   *          -> InvitationTokenRepository.findActiveByHash
   *
   * @returns 200 OK { success: true, data: { invitation: StaffInvitationPreview }, error: null, meta: {} }
   * @throws 400 Bad Request (Invalid or expired invitation token)
   */
  inspectInvitation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { token } = validateQuery(
        inspectInvitationQuerySchema,
        req.query,
        'Invalid invitation query',
      );
      const invitation = await this.deps.inspectStaffInvitationUseCase.execute({ token });
      respondOk(res, 200, { invitation });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Accepts a team invitation token, establishes credentials, activates workspace membership,
   * and issues an authenticated session pair.
   *
   * @http POST /api/v1/auth/invitations/accept
   * @body
   *   - token: string
   *   - password?: string (required for new/passwordless users)
   *   - firstName?: string
   *   - lastName?: string
   *   - deviceName?: string
   *   - deviceType: 'desktop' | 'mobile' | 'tablet' | 'unknown'
   *
   * @flow
   *   Client -> AuthController.acceptInvitation
   *          -> validateBody(acceptInvitationSchema)
   *          -> tryResolveAuthenticatedUser (optional Bearer context)
   *          -> AcceptStaffInvitationUseCase.execute
   *          -> InvitationTokenRepository.consumeByIdAtomic
   *          -> InvitationMembershipActivator.activateInvitedMember
   *          -> SessionRepository.createSession
   *
   * @returns 200 OK { success: true, data: { user: AuthUserResponse, businessId: string, tokens: { accessToken } }, error: null, meta: {} }
   *          plus `Set-Cookie: salon_refresh_token=...` (HttpOnly).
   * @throws 400 Bad Request (Validation failure or missing password for new user)
   * @throws 409 Conflict (Invitation already consumed)
   */
  acceptInvitation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { token, password, firstName, lastName, deviceName, deviceType, confirmSessionSwitch } =
        validateBody(acceptInvitationSchema, req.body, 'Invalid invitation acceptance data');

      const authenticatedCaller = tryResolveAuthenticatedUser(req, this.deps.tokenService);
      const browserRefreshToken: unknown = req.cookies?.[REFRESH_COOKIE_NAME];

      const result = await this.deps.acceptStaffInvitationUseCase.execute({
        token,
        passwordPlainText: password,
        firstName,
        lastName,
        authenticatedUserId: authenticatedCaller?.userId,
        browserRefreshToken:
          typeof browserRefreshToken === 'string' ? browserRefreshToken : undefined,
        confirmSessionSwitch,
        deviceName,
        deviceType,
        userAgent: req.get('user-agent'),
        ip: req.ip,
      });

      // Deliver refresh token strictly via HttpOnly cookie — never in the JSON body.
      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, this.deps.refreshCookieOptions);

      respondOk(res, 200, {
        user: toAuthUserResponse(result.user),
        businessId: result.businessId,
        tokens: {
          accessToken: result.accessToken,
        },
      });
    } catch (error) {
      next(error);
    }
  };
}
