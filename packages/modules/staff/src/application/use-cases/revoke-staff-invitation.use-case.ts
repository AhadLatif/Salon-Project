import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import type { IStaffOnboardingPort } from '../ports/staff-onboarding.port.js';
import type { IStaffRepository } from '../ports/staff-repository.port.js';

/**
 * Revokes / cancels an unaccepted workspace invitation for a team member,
 * invalidating all pending invitation tokens and reverting the member to
 * schedule-only status.
 */
export class RevokeStaffInvitationUseCase {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly staffOnboardingPort: IStaffOnboardingPort,
  ) {}

  async execute(businessId: string, staffMemberId: string): Promise<void> {
    const staff = await this.staffRepository.findById(businessId, staffMemberId);
    if (!staff) {
      throw new ResourceNotFoundError('Staff member not found');
    }

    if (staff.status !== 'active') {
      throw new ConflictError('Cannot cancel invitation for an archived team member.');
    }

    await this.staffOnboardingPort.revokePendingInvitation(businessId, staff.businessMemberId);
  }
}
