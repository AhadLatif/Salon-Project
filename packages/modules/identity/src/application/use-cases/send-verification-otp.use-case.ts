import crypto from 'node:crypto';
import { ConflictError } from '@salon/shared';
import type { IEmailService } from '../ports/email-service.port.js';
import type { IOtpRepository } from '../ports/otp-repository.port.js';
import type { ITokenService } from '../ports/token-service.port.js';
import type { IUserRepository } from '../ports/user-repository.port.js';

export interface SendVerificationOtpCommand {
  email: string;
}

export interface SendVerificationOtpResult {
  message: string;
  signupToken?: string | undefined;
}

/**
 * Generates and dispatches a 6-digit email verification OTP.
 * For existing unverified users, persists in user_tokens.
 * For new users (pre-signup), generates a cryptographically signed signupToken.
 */
export class SendVerificationOtpUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly otpRepository: IOtpRepository,
    private readonly emailService: IEmailService,
    private readonly tokenService?: ITokenService,
  ) {}

  async execute(command: SendVerificationOtpCommand): Promise<SendVerificationOtpResult> {
    const normalizedEmail = command.email.trim().toLowerCase();
    const user = await this.userRepository.findByEmail(normalizedEmail);

    if (user) {
      if (user.emailVerifiedAt) {
        return {
          message: 'If an account exists with this email, a verification code has been sent.',
        };
      }

      // Rate limit: prevent flooding email service if code was requested within the last 60 seconds
      const existingActive = await this.otpRepository.findActiveOtp(user.id, 'email_verification');
      if (existingActive) {
        const elapsedMs = Date.now() - existingActive.createdAt.getTime();
        if (elapsedMs < 60_000) {
          const secondsRemaining = Math.ceil((60_000 - elapsedMs) / 1000);
          throw new ConflictError(
            `Please wait ${secondsRemaining} seconds before requesting another verification code.`,
          );
        }
      }

      // Invalidate any previously generated unconsumed verification tokens for this user
      await this.otpRepository.invalidateAllActive(user.id, 'email_verification');

      // Generate secure 6-digit numeric code
      const code = crypto.randomInt(100000, 1000000).toString();
      const tokenHash = crypto.createHash('sha256').update(code).digest('hex');
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      await this.otpRepository.create({
        userId: user.id,
        tokenType: 'email_verification',
        tokenHash,
        expiresAt,
      });

      await this.emailService.sendOtp(user.primaryEmail, code);
      return { message: 'Verification code sent.' };
    }

    // New user pre-registration verification:
    const code = crypto.randomInt(100000, 1000000).toString();
    const tokenHash = crypto.createHash('sha256').update(code).digest('hex');

    const signupToken = this.tokenService?.generateSignupToken({
      email: normalizedEmail,
      tokenHash,
    });

    await this.emailService.sendOtp(normalizedEmail, code);

    const result: SendVerificationOtpResult = {
      message: 'Verification code sent.',
    };
    if (signupToken) {
      result.signupToken = signupToken;
    }

    return result;
  }
}
