import { ConflictError } from '@salon/shared';
import { describe, expect, it, vi } from 'vitest';
import type { IInvitationMembershipActivator } from '../src/application/ports/invitation-membership-activator.port.js';
import type { IInvitationTokenRepository } from '../src/application/ports/invitation-token-repository.port.js';
import type { IPasswordService } from '../src/application/ports/password-service.port.js';
import type { ISessionRepository } from '../src/application/ports/session-repository.port.js';
import type { ITokenService } from '../src/application/ports/token-service.port.js';
import type { IUserRepository } from '../src/application/ports/user-repository.port.js';
import { AcceptStaffInvitationUseCase } from '../src/application/use-cases/accept-staff-invitation.use-case.js';

describe('AcceptStaffInvitationUseCase — Active Session Conflict Guard (CHECKLIST-02 Task 2.2)', () => {
  const validToken = 'a'.repeat(64);
  const callerUserId = '11111111-1111-4111-8111-111111111111';
  const invitedUserId = '22222222-2222-4222-8222-222222222222';
  const businessId = '33333333-3333-4333-8333-333333333333';
  const businessMemberId = '44444444-4444-4444-8444-444444444444';

  function buildUseCase(recipientExists = true) {
    const invitationTokenRepository: IInvitationTokenRepository = {
      findActiveByHash: vi.fn().mockResolvedValue({
        id: 'inv-1',
        userId: recipientExists ? invitedUserId : null,
        context: {
          email: 'invited.staff@example.com',
          firstName: 'Sarah',
          lastName: 'Jenkins',
          businessId,
          businessMemberId,
        },
        expiresAt: new Date(Date.now() + 3600_000),
      }),
      consumeByIdAtomic: vi.fn().mockResolvedValue(true),
      createInvitationToken: vi.fn(),
      invalidateActiveForMember: vi.fn(),
    } as unknown as IInvitationTokenRepository;

    const userRepository: IUserRepository = {
      findById: vi.fn().mockResolvedValue(
        recipientExists
          ? {
              id: invitedUserId,
              primaryEmail: 'invited.staff@example.com',
              firstName: 'Sarah',
              lastName: 'Jenkins',
              status: 'active',
              emailVerifiedAt: new Date(),
            }
          : null,
      ),
      findByEmail: vi.fn().mockResolvedValue(null),
      findUserPassword: vi.fn().mockResolvedValue('hashed-pass'),
      findEmailAuthProvider: vi.fn().mockResolvedValue('provider-1'),
      markEmailVerified: vi.fn(),
      createWithEmailAuth: vi.fn(),
    } as unknown as IUserRepository;

    const passwordService: IPasswordService = {
      hash: vi.fn().mockResolvedValue('hashed-pass'),
      compare: vi.fn().mockResolvedValue(true),
    };

    const tokenService: ITokenService = {
      generateAccessToken: vi.fn().mockReturnValue('access-token-123'),
      generateRefreshToken: vi.fn().mockReturnValue('refresh-token-123'),
      hashRefreshToken: vi.fn().mockReturnValue('refresh-hash-123'),
      verifyToken: vi.fn(),
    };

    const sessionRepository: ISessionRepository = {
      create: vi.fn().mockResolvedValue(undefined),
    } as unknown as ISessionRepository;

    const membershipActivator: IInvitationMembershipActivator = {
      activateInvitedMember: vi.fn().mockResolvedValue(undefined),
    } as unknown as IInvitationMembershipActivator;

    const useCase = new AcceptStaffInvitationUseCase(
      invitationTokenRepository,
      userRepository,
      passwordService,
      tokenService,
      sessionRepository,
      membershipActivator,
    );

    return {
      useCase,
      invitationTokenRepository,
      sessionRepository,
      membershipActivator,
    };
  }

  it('rejects with 409 ACTIVE_SESSION_CONFLICT before consuming the token when an authenticated caller differs from the invited recipient and confirmSessionSwitch is not set', async () => {
    const { useCase, invitationTokenRepository, sessionRepository } = buildUseCase(true);

    await expect(
      useCase.execute({
        token: validToken,
        passwordPlainText: 'ValidPass123!',
        authenticatedUserId: callerUserId,
        confirmSessionSwitch: false,
        deviceType: 'desktop',
      }),
    ).rejects.toSatisfy((err: unknown) => {
      return err instanceof ConflictError && err.code === 'ACTIVE_SESSION_CONFLICT';
    });

    // Token must remain unconsumed and no session may be issued
    expect(invitationTokenRepository.consumeByIdAtomic).not.toHaveBeenCalled();
    expect(sessionRepository.create).not.toHaveBeenCalled();
  });

  it('allows switching accounts when confirmSessionSwitch is explicitly true', async () => {
    const { useCase, invitationTokenRepository, sessionRepository } = buildUseCase(true);

    const result = await useCase.execute({
      token: validToken,
      passwordPlainText: 'ValidPass123!',
      authenticatedUserId: callerUserId,
      confirmSessionSwitch: true,
      deviceType: 'desktop',
    });

    expect(invitationTokenRepository.consumeByIdAtomic).toHaveBeenCalledWith('inv-1');
    expect(sessionRepository.create).toHaveBeenCalled();
    expect(result.user.id).toBe(invitedUserId);
  });

  it('allows same-user acceptance without confirmSessionSwitch', async () => {
    const { useCase, invitationTokenRepository } = buildUseCase(true);

    const result = await useCase.execute({
      token: validToken,
      authenticatedUserId: invitedUserId,
      deviceType: 'desktop',
    });

    expect(invitationTokenRepository.consumeByIdAtomic).toHaveBeenCalledWith('inv-1');
    expect(result.user.id).toBe(invitedUserId);
  });
});
