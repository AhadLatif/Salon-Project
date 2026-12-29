import crypto from 'node:crypto';
import { ConflictError, UnauthorizedError, ValidationError } from '@salon/shared';
import { isSessionActive } from '../../domain/entities/session.entity.js';
import type { UserEntity } from '../../domain/entities/user.entity.js';
import { SESSION_TTL_MS } from '../../domain/session-policy.js';
import type { IInvitationMembershipActivator } from '../ports/invitation-membership-activator.port.js';
import type { IInvitationTokenRepository } from '../ports/invitation-token-repository.port.js';
import type { IPasswordService } from '../ports/password-service.port.js';
import type { ISessionRepository } from '../ports/session-repository.port.js';
import type { ITokenService } from '../ports/token-service.port.js';
import type { IUserRepository } from '../ports/user-repository.port.js';

const DUMMY_PASSWORD_HASH = '$2b$10$C6UzMDM.H6dfI/f/IKcEe.6z7Y3G0F1XeQ7v1lJ2wq9pQ0j1nHq3u';

export interface AcceptStaffInvitationCommand {
  token: string;
  passwordPlainText?: string | undefined;
  firstName?: string | undefined;
  lastName?: string | undefined;
  authenticatedUserId?: string | undefined;
  browserRefreshToken?: string | undefined;
  confirmSessionSwitch?: boolean | undefined;
  deviceName?: string | undefined;
  deviceType: 'desktop' | 'mobile' | 'tablet' | 'unknown';
  userAgent?: string | undefined;
  ip?: string | undefined;
}

export interface AcceptStaffInvitationResult {
  user: UserEntity;
  businessId: string;
  accessToken: string;
  refreshToken: string;
}

/**
 * Atomically consumes a one-time staff invitation token, sets up credentials (for new users)
 * or verifies ownership (for existing platform accounts), activates the workspace membership,
 * and issues an authenticated session pair.
 */
export class AcceptStaffInvitationUseCase {
  constructor(
    private readonly invitationTokenRepository: IInvitationTokenRepository,
    private readonly userRepository: IUserRepository,
    private readonly passwordService: IPasswordService,
    private readonly tokenService: ITokenService,
    private readonly sessionRepository: ISessionRepository,
    private readonly membershipActivator: IInvitationMembershipActivator,
  ) {}

  async execute(command: AcceptStaffInvitationCommand): Promise<AcceptStaffInvitationResult> {
    const cleanToken = command.token.trim();
    const tokenHash = crypto.createHash('sha256').update(cleanToken).digest('hex');

    const invitation = await this.invitationTokenRepository.findActiveByHash(tokenHash);
    if (!invitation) {
      throw new ValidationError('Invitation link is invalid, expired, or has already been used.', {
        token: 'Invalid or expired invitation token.',
      });
    }

    let user = invitation.userId
      ? await this.userRepository.findById(invitation.userId)
      : await this.userRepository.findByEmail(invitation.context.email);

    if (user && user.status !== 'active') {
      throw new ValidationError('Invitation recipient account is no longer active.', {
        token: 'Recipient account unavailable.',
      });
    }

    if (!command.confirmSessionSwitch) {
      const browserSession = command.browserRefreshToken
        ? await this.sessionRepository.findByTokenHash(
            this.tokenService.hashRefreshToken(command.browserRefreshToken),
          )
        : null;
      // Cookie identifies a session that would be replaced. Recipient authentication
      // still requires a matching bearer token or the account password.
      const hasBrowserConflict =
        browserSession &&
        isSessionActive(browserSession.session) &&
        browserSession.session.userId !== user?.id;
      if (
        hasBrowserConflict ||
        (command.authenticatedUserId && command.authenticatedUserId !== user?.id)
      ) {
        throw new ConflictError(
          `An active session for a different account is currently signed in. Confirm switching accounts or sign out before accepting the invitation for ${invitation.context.email}.`,
          'ACTIVE_SESSION_CONFLICT',
        );
      }
    }

    let authProviderId: string | null = null;

    if (!user) {
      // ── Case A: New invited user (no platform account yet) — must set up a password ──
      if (!command.passwordPlainText) {
        throw new ValidationError('Password is required to finish setting up your account.', {
          password: 'Password is required.',
        });
      }

      const passwordHash = await this.passwordService.hash(command.passwordPlainText);

      // Atomic CAS consumption prevents concurrent replay before mutating user/membership state
      const consumed = await this.invitationTokenRepository.consumeByIdAtomic(invitation.id);
      if (!consumed) {
        throw new ConflictError('This invitation has already been accepted.');
      }

      user = await this.userRepository.createWithEmailAuth(
        {
          firstName: command.firstName?.trim() || invitation.context.firstName,
          lastName: command.lastName?.trim() || invitation.context.lastName,
          primaryEmail: invitation.context.email,
        },
        passwordHash,
      );

      try {
        await this.membershipActivator.activateInvitedMember(
          invitation.context.businessId,
          invitation.context.businessMemberId,
          user.id,
        );
      } catch (error) {
        if (this.userRepository.deleteById) {
          await this.userRepository.deleteById(user.id);
        }
        throw error;
      }

      await this.userRepository.markEmailVerified(user.id);
      user = (await this.userRepository.findById(user.id)) ?? user;
      authProviderId = await this.userRepository.findEmailAuthProvider(user.id);
    } else {
      // ── Case B: Existing platform user — verify session or password ──────────
      // SECURITY: Never issue a session on an existing account merely from possession of
      // an email link; require either an active Bearer session for that exact user or
      // constant-time password verification.
      const isAuthenticatedAsRecipient = command.authenticatedUserId === user.id;

      if (!isAuthenticatedAsRecipient) {
        if (!command.passwordPlainText) {
          throw new ValidationError(
            'An account with this email already exists. Please enter your password or sign in first to accept this invitation.',
            { password: 'Password is required for existing accounts.' },
          );
        }

        const storedHash = await this.userRepository.findUserPassword(user.id);
        if (!storedHash) {
          await this.passwordService.compare(command.passwordPlainText, DUMMY_PASSWORD_HASH);
          throw new Error(`Password hash missing for existing user ${user.id}`);
        }

        const matches = await this.passwordService.compare(command.passwordPlainText, storedHash);
        if (!matches) {
          throw new UnauthorizedError('Invalid password');
        }
      }

      const consumed = await this.invitationTokenRepository.consumeByIdAtomic(invitation.id);
      if (!consumed) {
        throw new ConflictError('This invitation has already been accepted.');
      }

      await this.membershipActivator.activateInvitedMember(
        invitation.context.businessId,
        invitation.context.businessMemberId,
        user.id,
      );

      if (!user.emailVerifiedAt) {
        await this.userRepository.markEmailVerified(user.id);
        user = (await this.userRepository.findById(user.id)) ?? user;
      }

      authProviderId = await this.userRepository.findEmailAuthProvider(user.id);
    }

    if (!authProviderId) {
      throw new Error(
        `Email auth provider missing after invitation acceptance for user ${user.id}`,
      );
    }

    const refreshToken = this.tokenService.generateRefreshToken();
    const refreshTokenHash = this.tokenService.hashRefreshToken(refreshToken);

    await this.sessionRepository.create({
      userId: user.id,
      authProviderId,
      refreshTokenHash,
      deviceName: command.deviceName ?? null,
      deviceType: command.deviceType,
      userAgent: command.userAgent ?? null,
      createdIp: command.ip ?? null,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    });

    const accessToken = this.tokenService.generateAccessToken({
      userId: user.id,
      email: user.primaryEmail,
    });

    return {
      user,
      businessId: invitation.context.businessId,
      accessToken,
      refreshToken,
    };
  }
}
