import crypto from 'node:crypto';
import { ConflictError } from '@salon/shared';
import type { UserEntity } from '../../domain/entities/user.entity.js';
import { SESSION_TTL_MS } from '../../domain/session-policy.js';
import type { IEmailService } from '../ports/email-service.port.js';
import type { IOtpRepository } from '../ports/otp-repository.port.js';
import type { IPasswordService } from '../ports/password-service.port.js';
import type { ISessionRepository } from '../ports/session-repository.port.js';
import type { ITokenService } from '../ports/token-service.port.js';
import type { IUserRepository, NewUserPayload } from '../ports/user-repository.port.js';

export interface RegisterUserCommand {
  firstName: string;
  lastName: string;
  email: string;
  passwordPlainText: string;
}

export interface RegisterUserResult {
  user: UserEntity;
  accessToken: string;
  refreshToken: string;
}

/**
 * Registers a new user account with email and password.
 * Hashes passwords with argon2, checks email uniqueness (or allows claiming pre-invited staff accounts),
 * issues initial auth tokens, and dispatches an email verification OTP when configured.
 */
export class RegisterUserUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordService: IPasswordService,
    private readonly tokenService: ITokenService,
    private readonly sessionRepository: ISessionRepository,
    private readonly emailService?: IEmailService,
    private readonly otpRepository?: IOtpRepository,
  ) {}

  async execute(command: RegisterUserCommand): Promise<RegisterUserResult> {
    // 1. Business Rule: Prevent duplicate emails
    const existingUser = await this.userRepository.findByEmail(command.email);
    if (existingUser) {
      throw new ConflictError('A user with this email address already exists.');
    }

    // 2. Hash password via IPasswordService port
    const hashedPassword = await this.passwordService.hash(command.passwordPlainText);

    // 3. Prepare entity payload
    const newUserPayload: NewUserPayload = {
      firstName: command.firstName,
      lastName: command.lastName,
      primaryEmail: command.email,
    };

    // 4. Persist via IUserRepository port (creates user + email auth provider)
    const createdUser = await this.userRepository.createWithEmailAuth(
      newUserPayload,
      hashedPassword,
    );

    // 5. Find the email auth provider (required by user_sessions FK)
    const authProviderId = await this.userRepository.findEmailAuthProvider(createdUser.id);
    if (!authProviderId) {
      // Internal invariant broken: user was created but auth provider is missing.
      // This is a 500, not a 401. Do not leak internal details to the client.
      throw new Error(`Email auth provider missing for newly created user ${createdUser.id}`);
    }

    // 6. Auto-session: create a session so the user is logged in immediately
    const refreshToken = this.tokenService.generateRefreshToken();
    const refreshTokenHash = this.tokenService.hashRefreshToken(refreshToken);
    await this.sessionRepository.create({
      userId: createdUser.id,
      authProviderId,
      refreshTokenHash,
      deviceType: 'unknown',
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    });

    // 7. Issue stateless access token
    const tokenPayload = { userId: createdUser.id, email: createdUser.primaryEmail };
    const accessToken = this.tokenService.generateAccessToken(tokenPayload);

    // 8. Dispatch email verification OTP if services are configured
    if (this.emailService && this.otpRepository) {
      try {
        const otpCode = crypto.randomInt(100000, 1000000).toString();
        const tokenHash = crypto.createHash('sha256').update(otpCode).digest('hex');
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

        await this.otpRepository.create({
          userId: createdUser.id,
          tokenType: 'email_verification',
          tokenHash,
          expiresAt,
        });

        await this.emailService.sendOtp(createdUser.primaryEmail, otpCode);
      } catch (err) {
        // Per architecture design: verification delivery failures must not abort account creation.
        // The user can request an OTP resend later.
        console.warn('[RegisterUserUseCase] Failed to send initial verification email:', err);
      }
    }

    return {
      user: createdUser,
      accessToken,
      refreshToken,
    };
  }
}
