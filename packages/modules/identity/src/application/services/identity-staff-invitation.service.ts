import crypto from 'node:crypto';
import type { IEmailService } from '../ports/email-service.port.js';
import type { IInvitationTokenRepository } from '../ports/invitation-token-repository.port.js';
import type { IUserRepository } from '../ports/user-repository.port.js';

export const STAFF_INVITATION_TTL_DAYS = 7;
const STAFF_INVITATION_TTL_MS = STAFF_INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000;

export interface IssueAndSendInvitationInput {
  userId: string | null;
  toEmail: string;
  firstName?: string | undefined;
  lastName?: string | undefined;
  inviteeName: string;
  businessId: string;
  businessName: string;
  businessMemberId: string;
  roleId: string;
  roleName: string;
}

export interface IIdentityStaffInvitationService {
  findUserByEmail(email: string): Promise<{ userId: string; email: string } | null>;
  issueAndSendInvitation(input: IssueAndSendInvitationInput): Promise<{ expiresAt: Date }>;
  invalidateInvitationsForBusiness(businessId: string, businessMemberId: string): Promise<void>;
  getUserEmailsByIds(userIds: string[]): Promise<Map<string, string>>;
  getUserProfileById(userId: string): Promise<{
    userId: string;
    email: string | null;
    firstName: string;
    lastName: string;
  } | null>;
}

function resolveNameParts(input: IssueAndSendInvitationInput): {
  firstName: string;
  lastName: string;
} {
  if (input.firstName?.trim()) {
    return {
      firstName: input.firstName.trim(),
      lastName: input.lastName?.trim() || 'Member',
    };
  }
  const parts = input.inviteeName.trim().split(/\s+/);
  return {
    firstName: parts[0] || 'Team',
    lastName: parts.slice(1).join(' ') || 'Member',
  };
}

/**
 * Identity-owned application service exposing narrow user & invitation-token operations
 * for cross-module staff onboarding without leaking `users` or `user_tokens` queries
 * outside `@salon/identity`.
 */
export class IdentityStaffInvitationService implements IIdentityStaffInvitationService {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly invitationTokenRepository: IInvitationTokenRepository,
    private readonly emailService: IEmailService,
    private readonly frontendUrl: string,
  ) {}

  async findUserByEmail(email: string): Promise<{ userId: string; email: string } | null> {
    const normalized = email.trim().toLowerCase();
    const user = await this.userRepository.findByEmail(normalized);
    if (!user) return null;
    return { userId: user.id, email: user.primaryEmail };
  }

  async issueAndSendInvitation(input: IssueAndSendInvitationInput): Promise<{ expiresAt: Date }> {
    await this.invitationTokenRepository.invalidateActiveForBusiness(
      input.businessId,
      input.businessMemberId,
    );

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + STAFF_INVITATION_TTL_MS);
    const normalizedEmail = input.toEmail.trim().toLowerCase();
    const { firstName, lastName } = resolveNameParts(input);

    await this.invitationTokenRepository.create({
      userId: input.userId,
      tokenHash,
      expiresAt,
      context: {
        businessId: input.businessId,
        businessName: input.businessName,
        businessMemberId: input.businessMemberId,
        roleId: input.roleId,
        roleName: input.roleName,
        email: normalizedEmail,
        firstName,
        lastName,
      },
    });

    const cleanBaseUrl = this.frontendUrl.replace(/\/+$/, '');
    const inviteUrl = `${cleanBaseUrl}/auth/invite?token=${encodeURIComponent(rawToken)}`;

    await this.emailService.sendStaffInvitation({
      toEmail: normalizedEmail,
      inviteeName: input.inviteeName,
      businessName: input.businessName,
      roleName: input.roleName,
      inviteUrl,
      expiresInDays: STAFF_INVITATION_TTL_DAYS,
    });

    return { expiresAt };
  }

  async invalidateInvitationsForBusiness(
    businessId: string,
    businessMemberId: string,
  ): Promise<void> {
    await this.invitationTokenRepository.invalidateActiveForBusiness(businessId, businessMemberId);
  }

  async getUserEmailsByIds(userIds: string[]): Promise<Map<string, string>> {
    if (userIds.length === 0 || !this.userRepository.findEmailsByIds) {
      return new Map();
    }
    return await this.userRepository.findEmailsByIds(userIds);
  }

  async getUserProfileById(userId: string): Promise<{
    userId: string;
    email: string | null;
    firstName: string;
    lastName: string;
  } | null> {
    const user = await this.userRepository.findById(userId);
    if (!user) return null;
    return {
      userId: user.id,
      email: user.primaryEmail,
      firstName: user.firstName,
      lastName: user.lastName,
    };
  }
}
