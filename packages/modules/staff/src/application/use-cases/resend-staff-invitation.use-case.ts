import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import type { IStaffOnboardingPort } from '../ports/staff-onboarding.port.js';
import type { IStaffRepository } from '../ports/staff-repository.port.js';

export interface ResendStaffInvitationResult {
  email: string;
  expiresAt: Date;
}

/**
 * Invalidates any previous unconsumed workspace invitation tokens for a pending
 * team member and dispatches a fresh 7-day invitation email.
 */
export class ResendStaffInvitationUseCase {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly staffOnboardingPort: IStaffOnboardingPort,
  ) {}

  async execute(businessId: string, staffMemberId: string): Promise<ResendStaffInvitationResult> {
    const staff = await this.staffRepository.findById(businessId, staffMemberId);
    if (!staff) {
      throw new ResourceNotFoundError('Staff member not found');
    }

    if (staff.status !== 'active') {
      throw new ConflictError(
        'Cannot send an invitation to an archived team member. Please reactivate them first.',
      );
    }

    return await this.staffOnboardingPort.resendStaffInvitation({
      businessId,
      businessMemberId: staff.businessMemberId,
      inviteeName: staff.displayName,
    });
  }
}
