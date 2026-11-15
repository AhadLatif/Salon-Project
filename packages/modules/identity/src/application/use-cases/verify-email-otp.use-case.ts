import crypto from 'node:crypto';
import { ValidationError } from '@salon/shared';
import type { UserEntity } from '../../domain/entities/user.entity.js';
import type { IOtpRepository } from '../ports/otp-repository.port.js';
import type { ITokenService } from '../ports/token-service.port.js';
import type { IUserRepository } from '../ports/user-repository.port.js';

export interface VerifyEmailOtpCommand {
  email: string;
  code: string;
  signupToken?: string | undefined;
}

export interface VerifyEmailOtpResult {
  user?: UserEntity | undefined;
  emailVerified: boolean;
}

/**
 * Validates a 6-digit OTP code against:
 * 1. An active persistent token in user_tokens for registered users.
 * 2. A signed stateless signupToken for pre-registration users.
 *
 * All comparisons are performed in constant-time (timingSafeEqual) to prevent timing side channels.
 */
export class VerifyEmailOtpUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly otpRepository: IOtpRepository,
    private readonly tokenService?: ITokenService,
  ) {}

  async execute(command: VerifyEmailOtpCommand): Promise<VerifyEmailOtpResult> {
    const normalizedEmail = command.email.trim().toLowerCase();
    const cleanCode = command.code.trim();

    const user = await this.userRepository.findByEmail(normalizedEmail);

    if (user) {
      if (user.emailVerifiedAt) {
        return {
          user,
          emailVerified: true,
        };
      }

      const activeOtp = await this.otpRepository.findActiveOtp(user.id, 'email_verification');
      if (!activeOtp) {
        throw new ValidationError('Invalid or expired verification code.');
      }

      // Compute SHA-256 hash of the presented code
      const presentedHash = crypto.createHash('sha256').update(cleanCode).digest('hex');

      // Constant-time comparison to prevent timing attacks
      const storedBuf = Buffer.from(activeOtp.tokenHash, 'hex');
      const presentedBuf = Buffer.from(presentedHash, 'hex');

      if (
        storedBuf.length !== presentedBuf.length ||
        !crypto.timingSafeEqual(storedBuf, presentedBuf)
      ) {
        const attempts =
          typeof activeOtp.context?.attempts === 'number' ? activeOtp.context.attempts : 0;
        await this.otpRepository.recordFailedAttempt(activeOtp.id, attempts);

        if (attempts + 1 >= 5) {
          throw new ValidationError(
            'Too many invalid verification attempts. This code has expired; please request a new code.',
            { code: 'Maximum verification attempts exceeded.' },
          );
        }

        throw new ValidationError('Invalid or expired verification code.');
      }

      // 1. Mark token as consumed
      await this.otpRepository.consume(activeOtp.id);

      // 2. Mark email verified in users table
      await this.userRepository.markEmailVerified(user.id);

      const updatedUser = (await this.userRepository.findById(user.id)) ?? user;

      return {
        user: updatedUser,
        emailVerified: true,
      };
    }

    // Pre-registration stateless verification:
    if (command.signupToken && this.tokenService) {
      try {
        const payload = this.tokenService.verifySignupToken(command.signupToken);
        if (payload.email !== normalizedEmail) {
          throw new ValidationError('Invalid or expired verification code.');
        }

        const presentedHash = crypto.createHash('sha256').update(cleanCode).digest('hex');
        const storedBuf = Buffer.from(payload.tokenHash, 'hex');
        const presentedBuf = Buffer.from(presentedHash, 'hex');

        if (
          storedBuf.length !== presentedBuf.length ||
          !crypto.timingSafeEqual(storedBuf, presentedBuf)
        ) {
          throw new ValidationError('Invalid or expired verification code.');
        }

        return {
          emailVerified: true,
        };
      } catch (_err) {
        throw new ValidationError('Invalid or expired verification code.');
      }
    }

    throw new ValidationError('Invalid or expired verification code.');
  }
}
