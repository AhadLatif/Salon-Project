import crypto from 'node:crypto';
import { ValidationError } from '@salon/shared';
import type { IInvitationTokenRepository } from '../ports/invitation-token-repository.port.js';
import type { IUserRepository } from '../ports/user-repository.port.js';

export interface InspectStaffInvitationQuery {
  token: string;
}

export interface InspectedStaffInvitation {
  email: string;
  firstName: string;
  lastName: string;
  businessId: string;
  businessName: string;
  roleName: string;
  requiresPasswordSetup: boolean;
  expiresAt: Date;
}

/**
 * Validates an unconsumed, non-expired staff invitation token and returns the
 * onboarding metadata needed to render the invitation acceptance screen
 * (whether the user needs to create a password vs confirm an existing account).
 */
export class InspectStaffInvitationUseCase {
  constructor(
    private readonly invitationTokenRepository: IInvitationTokenRepository,
    private readonly userRepository: IUserRepository,
  ) {}

  async execute(query: InspectStaffInvitationQuery): Promise<InspectedStaffInvitation> {
    const cleanToken = query.token.trim();
    const tokenHash = crypto.createHash('sha256').update(cleanToken).digest('hex');

    const invitation = await this.invitationTokenRepository.findActiveByHash(tokenHash);
    if (!invitation) {
      throw new ValidationError('Invitation link is invalid, expired, or has already been used.', {
        token: 'Invalid or expired invitation token.',
      });
    }

    const existingUser = invitation.userId
      ? await this.userRepository.findById(invitation.userId)
      : await this.userRepository.findByEmail(invitation.context.email);

    if (existingUser && existingUser.status !== 'active') {
      throw new ValidationError('Invitation recipient account is no longer active.', {
        token: 'Recipient account unavailable.',
      });
    }

    return {
      email: existingUser?.primaryEmail ?? invitation.context.email,
      firstName: existingUser?.firstName ?? invitation.context.firstName,
      lastName: existingUser?.lastName ?? invitation.context.lastName,
      businessId: invitation.context.businessId,
      businessName: invitation.context.businessName,
      roleName: invitation.context.roleName,
      requiresPasswordSetup: existingUser === null,
      expiresAt: invitation.expiresAt,
    };
  }
}
