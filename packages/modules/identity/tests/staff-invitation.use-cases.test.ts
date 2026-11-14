import crypto from 'node:crypto';
import { ConflictError, ForbiddenError, UnauthorizedError, ValidationError } from '@salon/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IEmailService } from '../src/application/ports/email-service.port.js';
import type { IInvitationMembershipActivator } from '../src/application/ports/invitation-membership-activator.port.js';
import type {
  IInvitationTokenRepository,
  InvitationTokenRecord,
} from '../src/application/ports/invitation-token-repository.port.js';
import type { IPasswordService } from '../src/application/ports/password-service.port.js';
import type { ISessionRepository } from '../src/application/ports/session-repository.port.js';
import type { ITokenService } from '../src/application/ports/token-service.port.js';
import type { IUserRepository } from '../src/application/ports/user-repository.port.js';
import { IdentityStaffInvitationService } from '../src/application/services/identity-staff-invitation.service.js';
import { AcceptStaffInvitationUseCase } from '../src/application/use-cases/accept-staff-invitation.use-case.js';
import { InspectStaffInvitationUseCase } from '../src/application/use-cases/inspect-staff-invitation.use-case.js';
import type { SessionEntity } from '../src/domain/entities/session.entity.js';
import type { UserEntity } from '../src/domain/entities/user.entity.js';

describe('Staff Invitation Service & Use Cases', () => {
  const rawToken = 'a'.repeat(64);
  const expectedTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  const baseUser: UserEntity = {
    id: '11111111-1111-1111-1111-111111111111',
    firstName: 'Maya',
    lastName: 'Lin',
    primaryEmail: 'maya@example.com',
    primaryPhone: null,
    avatarUrl: null,
    status: 'active',
    emailVerifiedAt: null,
    phoneVerifiedAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };

  const baseInvitation: InvitationTokenRecord = {
    id: '22222222-2222-2222-2222-222222222222',
    userId: null,
    tokenHash: expectedTokenHash,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    consumedAt: null,
    context: {
      businessId: '33333333-3333-3333-3333-333333333333',
      businessName: 'Luxe Studio',
      businessMemberId: '44444444-4444-4444-4444-444444444444',
      roleId: '55555555-5555-5555-5555-555555555555',
      roleName: 'Staff',
      email: 'maya@example.com',
      firstName: 'Maya',
      lastName: 'Lin',
    },
    createdAt: new Date('2026-01-01T00:00:00Z'),
  };

  const mockSession: SessionEntity = {
    id: '66666666-6666-6666-6666-666666666666',
    userId: baseUser.id,
    authProviderId: '77777777-7777-7777-7777-777777777777',
    refreshTokenHash: 'hashed-refresh-token',
    previousRefreshTokenHash: null,
    deviceName: null,
    deviceType: 'unknown',
    userAgent: null,
    createdIp: null,
    lastIp: null,
    lastUsedAt: new Date(),
    expiresAt: new Date(Date.now() + 86_400_000),
    revokedAt: null,
    revokeReason: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  let invitationRepo: IInvitationTokenRepository;
  let userRepo: IUserRepository;
  let passwordService: IPasswordService;
  let tokenService: ITokenService;
  let sessionRepo: ISessionRepository;
  let membershipActivator: IInvitationMembershipActivator;
  let emailService: IEmailService;

  beforeEach(() => {
    invitationRepo = {
      create: vi.fn(),
      invalidateActiveForBusiness: vi.fn(),
      findActiveByHash: vi.fn(),
      consumeByIdAtomic: vi.fn(),
    };

    userRepo = {
      findByEmail: vi.fn(),
      findById: vi.fn(),
      createWithEmailAuth: vi.fn(),
      deleteById: vi.fn(),
      findEmailsByIds: vi.fn(),
      findUserPassword: vi.fn(),
      findEmailAuthProvider: vi.fn(),
      markEmailVerified: vi.fn(),
      updateProfile: vi.fn(),
      updatePassword: vi.fn(),
    };

    passwordService = {
      hash: vi.fn().mockResolvedValue('$2b$10$hashedpassword'),
      compare: vi.fn(),
    };

    tokenService = {
      generateAccessToken: vi.fn().mockReturnValue('mock-access-token'),
      generateRefreshToken: vi.fn().mockReturnValue('mock-refresh-token'),
      hashRefreshToken: vi.fn().mockReturnValue('hashed-refresh-token'),
      verifyToken: vi.fn(),
      generateSignupToken: vi.fn().mockReturnValue('mock-signup-token'),
      verifySignupToken: vi.fn(),
    };

    sessionRepo = {
      create: vi.fn().mockResolvedValue(mockSession),
      findByTokenHash: vi.fn(),
      rotateRefreshToken: vi.fn(),
      revoke: vi.fn(),
      revokeAllForUser: vi.fn(),
    };

    membershipActivator = {
      activateInvitedMember: vi.fn().mockResolvedValue(undefined),
    };

    emailService = {
      sendOtp: vi.fn(),
      sendStaffInvitation: vi.fn().mockResolvedValue(undefined),
    };
  });

  describe('InspectStaffInvitationUseCase', () => {
    it('should return requiresPasswordSetup: true for a newly invited user with no platform account', async () => {
      // Arrange
      vi.mocked(invitationRepo.findActiveByHash).mockResolvedValue(baseInvitation);
      vi.mocked(userRepo.findByEmail).mockResolvedValue(null);
      const useCase = new InspectStaffInvitationUseCase(invitationRepo, userRepo);

      // Act
      const result = await useCase.execute({ token: rawToken });

      // Assert
      expect(invitationRepo.findActiveByHash).toHaveBeenCalledWith(expectedTokenHash);
      expect(result).toEqual({
        email: 'maya@example.com',
        firstName: 'Maya',
        lastName: 'Lin',
        businessId: baseInvitation.context.businessId,
        businessName: 'Luxe Studio',
        roleName: 'Staff',
        requiresPasswordSetup: true,
        expiresAt: baseInvitation.expiresAt,
      });
    });

    it('should return requiresPasswordSetup: false for an existing platform user with email auth', async () => {
      // Arrange
      vi.mocked(invitationRepo.findActiveByHash).mockResolvedValue({
        ...baseInvitation,
        userId: baseUser.id,
      });
      vi.mocked(userRepo.findById).mockResolvedValue(baseUser);
      const useCase = new InspectStaffInvitationUseCase(invitationRepo, userRepo);

      // Act
      const result = await useCase.execute({ token: rawToken });

      // Assert
      expect(result.requiresPasswordSetup).toBe(false);
    });

    it('should throw ValidationError when invitation token is invalid or expired', async () => {
      // Arrange
      vi.mocked(invitationRepo.findActiveByHash).mockResolvedValue(null);
      const useCase = new InspectStaffInvitationUseCase(invitationRepo, userRepo);

      // Act & Assert
      await expect(useCase.execute({ token: rawToken })).rejects.toThrow(ValidationError);
    });
  });

  describe('AcceptStaffInvitationUseCase', () => {
    it('should create user with email auth, consume token atomically, activate membership, and create session for new user', async () => {
      // Arrange
      const verifiedUser: UserEntity = { ...baseUser, emailVerifiedAt: new Date() };
      vi.mocked(invitationRepo.findActiveByHash).mockResolvedValue(baseInvitation);
      vi.mocked(userRepo.findByEmail).mockResolvedValue(null);
      vi.mocked(userRepo.createWithEmailAuth).mockResolvedValue(baseUser);
      vi.mocked(userRepo.findById).mockResolvedValueOnce(verifiedUser);
      vi.mocked(userRepo.findEmailAuthProvider).mockResolvedValueOnce(
        '77777777-7777-7777-7777-777777777777',
      );
      vi.mocked(invitationRepo.consumeByIdAtomic).mockResolvedValue({
        ...baseInvitation,
        consumedAt: new Date(),
      });

      const useCase = new AcceptStaffInvitationUseCase(
        invitationRepo,
        userRepo,
        passwordService,
        tokenService,
        sessionRepo,
        membershipActivator,
      );

      // Act
      const result = await useCase.execute({
        token: rawToken,
        passwordPlainText: 'StrongPassword123!',
        firstName: 'Maya',
        lastName: 'Lin',
        deviceType: 'desktop',
      });

      // Assert
      expect(invitationRepo.consumeByIdAtomic).toHaveBeenCalledWith(baseInvitation.id);
      expect(userRepo.createWithEmailAuth).toHaveBeenCalledWith(
        {
          firstName: 'Maya',
          lastName: 'Lin',
          primaryEmail: 'maya@example.com',
        },
        '$2b$10$hashedpassword',
      );
      expect(membershipActivator.activateInvitedMember).toHaveBeenCalledWith(
        baseInvitation.context.businessId,
        baseInvitation.context.businessMemberId,
        baseUser.id,
      );
      expect(userRepo.markEmailVerified).toHaveBeenCalledWith(baseUser.id);
      expect(sessionRepo.create).toHaveBeenCalledTimes(1);
      expect(result.businessId).toBe(baseInvitation.context.businessId);
      expect(result.accessToken).toBe('mock-access-token');
      expect(result.refreshToken).toBe('mock-refresh-token');
    });

    it('should throw ValidationError before consuming token when new user omits password', async () => {
      // Arrange
      vi.mocked(invitationRepo.findActiveByHash).mockResolvedValue(baseInvitation);
      vi.mocked(userRepo.findByEmail).mockResolvedValue(null);

      const useCase = new AcceptStaffInvitationUseCase(
        invitationRepo,
        userRepo,
        passwordService,
        tokenService,
        sessionRepo,
        membershipActivator,
      );

      // Act & Assert
      await expect(
        useCase.execute({
          token: rawToken,
          deviceType: 'desktop',
        }),
      ).rejects.toThrow(ValidationError);

      expect(invitationRepo.consumeByIdAtomic).not.toHaveBeenCalled();
      expect(membershipActivator.activateInvitedMember).not.toHaveBeenCalled();
    });

    it('should roll back newly created user when workspace membership was revoked', async () => {
      // Arrange
      vi.mocked(invitationRepo.findActiveByHash).mockResolvedValue(baseInvitation);
      vi.mocked(userRepo.findByEmail).mockResolvedValue(null);
      vi.mocked(userRepo.createWithEmailAuth).mockResolvedValue(baseUser);
      vi.mocked(invitationRepo.consumeByIdAtomic).mockResolvedValue({
        ...baseInvitation,
        consumedAt: new Date(),
      });
      vi.mocked(membershipActivator.activateInvitedMember).mockRejectedValue(
        new ForbiddenError('This workspace invitation has been revoked by the business.'),
      );

      const useCase = new AcceptStaffInvitationUseCase(
        invitationRepo,
        userRepo,
        passwordService,
        tokenService,
        sessionRepo,
        membershipActivator,
      );

      // Act & Assert
      await expect(
        useCase.execute({
          token: rawToken,
          passwordPlainText: 'StrongPassword123!',
          deviceType: 'desktop',
        }),
      ).rejects.toThrow(ForbiddenError);

      expect(userRepo.deleteById).toHaveBeenCalledWith(baseUser.id);
    });

    it('should reject existing platform user with wrong password without burning token', async () => {
      // Arrange
      vi.mocked(invitationRepo.findActiveByHash).mockResolvedValue({
        ...baseInvitation,
        userId: baseUser.id,
      });
      vi.mocked(userRepo.findById).mockResolvedValue(baseUser);
      vi.mocked(userRepo.findUserPassword).mockResolvedValue('$2b$10$existinghash');
      vi.mocked(passwordService.compare).mockResolvedValue(false);

      const useCase = new AcceptStaffInvitationUseCase(
        invitationRepo,
        userRepo,
        passwordService,
        tokenService,
        sessionRepo,
        membershipActivator,
      );

      // Act & Assert
      await expect(
        useCase.execute({
          token: rawToken,
          passwordPlainText: 'WrongPassword123!',
          deviceType: 'desktop',
        }),
      ).rejects.toThrow(UnauthorizedError);

      expect(invitationRepo.consumeByIdAtomic).not.toHaveBeenCalled();
      expect(membershipActivator.activateInvitedMember).not.toHaveBeenCalled();
    });

    it('should allow an already-authenticated matching user to accept without re-entering password', async () => {
      // Arrange
      vi.mocked(invitationRepo.findActiveByHash).mockResolvedValue({
        ...baseInvitation,
        userId: baseUser.id,
      });
      vi.mocked(userRepo.findById).mockResolvedValue({
        ...baseUser,
        emailVerifiedAt: new Date(),
      });
      vi.mocked(userRepo.findEmailAuthProvider).mockResolvedValue(
        '77777777-7777-7777-7777-777777777777',
      );
      vi.mocked(invitationRepo.consumeByIdAtomic).mockResolvedValue({
        ...baseInvitation,
        userId: baseUser.id,
        consumedAt: new Date(),
      });

      const useCase = new AcceptStaffInvitationUseCase(
        invitationRepo,
        userRepo,
        passwordService,
        tokenService,
        sessionRepo,
        membershipActivator,
      );

      // Act
      const result = await useCase.execute({
        token: rawToken,
        authenticatedUserId: baseUser.id,
        deviceType: 'desktop',
      });

      // Assert
      expect(passwordService.compare).not.toHaveBeenCalled();
      expect(membershipActivator.activateInvitedMember).toHaveBeenCalledWith(
        baseInvitation.context.businessId,
        baseInvitation.context.businessMemberId,
        baseUser.id,
      );
      expect(result.accessToken).toBe('mock-access-token');
    });

    it('should throw ConflictError when concurrent request already consumed the invitation token', async () => {
      // Arrange
      vi.mocked(invitationRepo.findActiveByHash).mockResolvedValue(baseInvitation);
      vi.mocked(userRepo.findByEmail).mockResolvedValue(null);
      vi.mocked(invitationRepo.consumeByIdAtomic).mockResolvedValue(null);

      const useCase = new AcceptStaffInvitationUseCase(
        invitationRepo,
        userRepo,
        passwordService,
        tokenService,
        sessionRepo,
        membershipActivator,
      );

      // Act & Assert
      await expect(
        useCase.execute({
          token: rawToken,
          passwordPlainText: 'StrongPassword123!',
          deviceType: 'desktop',
        }),
      ).rejects.toThrow(ConflictError);

      expect(membershipActivator.activateInvitedMember).not.toHaveBeenCalled();
    });
  });

  describe('IdentityStaffInvitationService', () => {
    it('should invalidate previous business tokens, store only SHA-256 hash, and send raw token URL', async () => {
      // Arrange
      vi.mocked(invitationRepo.create).mockImplementation(async (data) => ({
        id: '88888888-8888-8888-8888-888888888888',
        userId: data.userId,
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
        consumedAt: null,
        context: data.context,
        createdAt: new Date(),
      }));

      const service = new IdentityStaffInvitationService(
        userRepo,
        invitationRepo,
        emailService,
        'https://partner.salon.test/',
      );

      // Act
      await service.issueAndSendInvitation({
        userId: baseUser.id,
        toEmail: 'maya@example.com',
        inviteeName: 'Maya Lin',
        businessId: baseInvitation.context.businessId,
        businessName: 'Luxe Studio',
        businessMemberId: baseInvitation.context.businessMemberId,
        roleId: baseInvitation.context.roleId,
        roleName: 'Staff',
      });

      // Assert
      expect(invitationRepo.invalidateActiveForBusiness).toHaveBeenCalledWith(
        baseInvitation.context.businessId,
        baseInvitation.context.businessMemberId,
      );
      expect(invitationRepo.create).toHaveBeenCalledTimes(1);
      expect(emailService.sendStaffInvitation).toHaveBeenCalledTimes(1);

      const storedPayload = vi.mocked(invitationRepo.create).mock.calls[0][0];
      const emailPayload = vi.mocked(emailService.sendStaffInvitation).mock.calls[0][0];

      expect(emailPayload.inviteUrl).toMatch(
        /^https:\/\/partner\.salon\.test\/auth\/invite\?token=[a-f0-9]{64}$/,
      );
      const sentRawToken = new URL(emailPayload.inviteUrl).searchParams.get('token') ?? '';
      const computedHash = crypto.createHash('sha256').update(sentRawToken).digest('hex');

      expect(storedPayload.tokenHash).toBe(computedHash);
      expect(storedPayload.tokenHash).not.toBe(sentRawToken);
    });
  });
});
