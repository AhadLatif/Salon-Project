import crypto from 'node:crypto';
import { ValidationError } from '@salon/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IEmailService } from '../src/application/ports/email-service.port.js';
import type {
  ActiveOtpEntity,
  IOtpRepository,
} from '../src/application/ports/otp-repository.port.js';
import type { ITokenService } from '../src/application/ports/token-service.port.js';
import type { IUserRepository } from '../src/application/ports/user-repository.port.js';
import { CheckEmailUseCase } from '../src/application/use-cases/check-email.use-case.js';
import { SendVerificationOtpUseCase } from '../src/application/use-cases/send-verification-otp.use-case.js';
import { VerifyEmailOtpUseCase } from '../src/application/use-cases/verify-email-otp.use-case.js';
import type { UserEntity } from '../src/domain/entities/user.entity.js';

describe('OTP & Email Verification Use Cases', () => {
  const mockUser: UserEntity = {
    id: '11111111-1111-1111-1111-111111111111',
    firstName: 'Jane',
    lastName: 'Doe',
    primaryEmail: 'jane@example.com',
    primaryPhone: null,
    avatarUrl: null,
    status: 'active',
    emailVerifiedAt: null,
    phoneVerifiedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  let userRepository: IUserRepository;
  let otpRepository: IOtpRepository;
  let emailService: IEmailService;
  let tokenService: ITokenService;

  beforeEach(() => {
    userRepository = {
      findByEmail: vi.fn(),
      findById: vi.fn(),
      createWithEmailAuth: vi.fn(),
      findUserPassword: vi.fn(),
      findEmailAuthProvider: vi.fn(),
      markEmailVerified: vi.fn(),
    };

    otpRepository = {
      create: vi.fn(),
      findActiveOtp: vi.fn(),
      consume: vi.fn(),
      recordFailedAttempt: vi.fn(),
      invalidateAllActive: vi.fn(),
    };

    emailService = {
      sendOtp: vi.fn(),
      sendStaffInvitation: vi.fn(),
    };

    tokenService = {
      generateAccessToken: vi.fn(),
      generateRefreshToken: vi.fn(),
      hashRefreshToken: vi.fn(),
      verifyToken: vi.fn(),
      generateSignupToken: vi.fn().mockReturnValue('mock-jwt-signup-token'),
      verifySignupToken: vi.fn(),
    };
  });

  describe('CheckEmailUseCase', () => {
    it('returns exists: true when email matches a user', async () => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue(mockUser);
      const useCase = new CheckEmailUseCase(userRepository);

      const result = await useCase.execute({ email: 'JANE@EXAMPLE.COM' });

      expect(userRepository.findByEmail).toHaveBeenCalledWith('jane@example.com');
      expect(result.exists).toBe(true);
    });

    it('returns exists: false when user is not found', async () => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue(null);
      const useCase = new CheckEmailUseCase(userRepository);

      const result = await useCase.execute({ email: 'unknown@example.com' });

      expect(result.exists).toBe(false);
    });
  });

  describe('SendVerificationOtpUseCase', () => {
    it('generates 6-digit OTP, stores hash in DB, and sends email for existing user', async () => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue(mockUser);
      const useCase = new SendVerificationOtpUseCase(
        userRepository,
        otpRepository,
        emailService,
        tokenService,
      );

      await useCase.execute({ email: 'jane@example.com' });

      expect(otpRepository.invalidateAllActive).toHaveBeenCalledWith(
        mockUser.id,
        'email_verification',
      );
      expect(otpRepository.create).toHaveBeenCalledTimes(1);

      const createCall = vi.mocked(otpRepository.create).mock.calls[0][0];
      expect(createCall.userId).toBe(mockUser.id);
      expect(createCall.tokenType).toBe('email_verification');
      expect(createCall.tokenHash).toHaveLength(64); // SHA-256 hex string

      expect(emailService.sendOtp).toHaveBeenCalledTimes(1);
      const [toEmail, sentOtp] = vi.mocked(emailService.sendOtp).mock.calls[0];
      expect(toEmail).toBe('jane@example.com');
      expect(sentOtp).toMatch(/^\d{6}$/);

      // Verify stored hash matches sent code
      const expectedHash = crypto.createHash('sha256').update(sentOtp).digest('hex');
      expect(createCall.tokenHash).toBe(expectedHash);
    });

    it('generates signed signupToken and dispatches email for new unregistered user', async () => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue(null);
      const useCase = new SendVerificationOtpUseCase(
        userRepository,
        otpRepository,
        emailService,
        tokenService,
      );

      const result = await useCase.execute({ email: 'newbie@example.com' });

      expect(otpRepository.create).not.toHaveBeenCalled();
      expect(tokenService.generateSignupToken).toHaveBeenCalledTimes(1);
      expect(result.signupToken).toBe('mock-jwt-signup-token');
      expect(emailService.sendOtp).toHaveBeenCalledTimes(1);
      const [toEmail, sentOtp] = vi.mocked(emailService.sendOtp).mock.calls[0];
      expect(toEmail).toBe('newbie@example.com');
      expect(sentOtp).toMatch(/^\d{6}$/);
    });

    it('silently returns generic message for already verified users to prevent enumeration', async () => {
      const verifiedUser: UserEntity = { ...mockUser, emailVerifiedAt: new Date() };
      vi.mocked(userRepository.findByEmail).mockResolvedValue(verifiedUser);
      const useCase = new SendVerificationOtpUseCase(
        userRepository,
        otpRepository,
        emailService,
        tokenService,
      );

      const result = await useCase.execute({ email: 'verified@example.com' });

      expect(otpRepository.create).not.toHaveBeenCalled();
      expect(emailService.sendOtp).not.toHaveBeenCalled();
      expect(result.message).toContain('If an account exists');
    });
  });

  describe('VerifyEmailOtpUseCase', () => {
    const rawOtp = '482910';
    const validHash = crypto.createHash('sha256').update(rawOtp).digest('hex');

    const activeOtp: ActiveOtpEntity = {
      id: 'token-uuid-1',
      userId: mockUser.id,
      tokenType: 'email_verification',
      tokenHash: validHash,
      expiresAt: new Date(Date.now() + 60000),
      consumedAt: null,
      createdAt: new Date(Date.now() - 70000), // created > 60s ago
    };

    it('verifies valid DB OTP, marks token consumed, and marks email verified', async () => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue(mockUser);
      vi.mocked(otpRepository.findActiveOtp).mockResolvedValue(activeOtp);
      vi.mocked(userRepository.findById).mockResolvedValue({
        ...mockUser,
        emailVerifiedAt: new Date(),
      });

      const useCase = new VerifyEmailOtpUseCase(userRepository, otpRepository, tokenService);
      const result = await useCase.execute({ email: 'jane@example.com', code: rawOtp });

      expect(otpRepository.consume).toHaveBeenCalledWith('token-uuid-1');
      expect(userRepository.markEmailVerified).toHaveBeenCalledWith(mockUser.id);
      expect(result.emailVerified).toBe(true);
    });

    it('verifies valid pre-registration stateless signupToken OTP for new user', async () => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue(null);
      vi.mocked(tokenService.verifySignupToken).mockReturnValue({
        email: 'newbie@example.com',
        tokenHash: validHash,
      });

      const useCase = new VerifyEmailOtpUseCase(userRepository, otpRepository, tokenService);
      const result = await useCase.execute({
        email: 'newbie@example.com',
        code: rawOtp,
        signupToken: 'valid-signup-jwt',
      });

      expect(tokenService.verifySignupToken).toHaveBeenCalledWith('valid-signup-jwt');
      expect(result.emailVerified).toBe(true);
      expect(otpRepository.consume).not.toHaveBeenCalled();
    });

    it('throws ValidationError when OTP does not match stored hash for registered user', async () => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue(mockUser);
      vi.mocked(otpRepository.findActiveOtp).mockResolvedValue(activeOtp);

      const useCase = new VerifyEmailOtpUseCase(userRepository, otpRepository, tokenService);

      await expect(useCase.execute({ email: 'jane@example.com', code: '999999' })).rejects.toThrow(
        ValidationError,
      );

      expect(otpRepository.consume).not.toHaveBeenCalled();
      expect(userRepository.markEmailVerified).not.toHaveBeenCalled();
    });

    it('throws ValidationError when signupToken email mismatches presented email', async () => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue(null);
      vi.mocked(tokenService.verifySignupToken).mockReturnValue({
        email: 'different@example.com',
        tokenHash: validHash,
      });

      const useCase = new VerifyEmailOtpUseCase(userRepository, otpRepository, tokenService);

      await expect(
        useCase.execute({
          email: 'newbie@example.com',
          code: rawOtp,
          signupToken: 'mismatched-jwt',
        }),
      ).rejects.toThrow(ValidationError);
    });

    it('throws ValidationError when no active OTP is found and no signupToken is present', async () => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue(mockUser);
      vi.mocked(otpRepository.findActiveOtp).mockResolvedValue(null);

      const useCase = new VerifyEmailOtpUseCase(userRepository, otpRepository, tokenService);

      await expect(useCase.execute({ email: 'jane@example.com', code: rawOtp })).rejects.toThrow(
        ValidationError,
      );
    });

    it('records failed attempt and locks out token when exceeding 5 attempts', async () => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue(mockUser);
      vi.mocked(otpRepository.findActiveOtp).mockResolvedValue({
        ...activeOtp,
        context: { attempts: 4 },
      });

      const useCase = new VerifyEmailOtpUseCase(userRepository, otpRepository, tokenService);

      await expect(useCase.execute({ email: 'jane@example.com', code: '000000' })).rejects.toThrow(
        'Too many invalid verification attempts',
      );

      expect(otpRepository.recordFailedAttempt).toHaveBeenCalledWith('token-uuid-1', 4);
    });
  });

  describe('SendVerificationOtpUseCase Rate Limiting', () => {
    it('throttles OTP resends within 60 seconds to prevent flooding', async () => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue({
        ...mockUser,
        emailVerifiedAt: null,
      });
      vi.mocked(otpRepository.findActiveOtp).mockResolvedValue({
        id: 'recent-token-1',
        userId: mockUser.id,
        tokenType: 'email_verification',
        tokenHash: 'somehash',
        expiresAt: new Date(Date.now() + 600000),
        consumedAt: null,
        createdAt: new Date(Date.now() - 20000), // created 20 seconds ago (< 60s)
      });

      const useCase = new SendVerificationOtpUseCase(
        userRepository,
        otpRepository,
        emailService,
        tokenService,
      );

      await expect(useCase.execute({ email: 'jane@example.com' })).rejects.toThrow(
        /Please wait \d+ seconds before requesting another verification code/,
      );

      expect(emailService.sendOtp).not.toHaveBeenCalled();
    });
  });
});
