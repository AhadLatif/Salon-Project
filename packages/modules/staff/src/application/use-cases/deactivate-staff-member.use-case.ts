import { ForbiddenError, ResourceNotFoundError } from '@salon/shared';
import type { IBusinessMemberValidator } from '../ports/business-member-validator.port.js';
import type { IStaffOnboardingPort } from '../ports/staff-onboarding.port.js';
import type { IStaffRepository } from '../ports/staff-repository.port.js';

export class DeactivateStaffMemberUseCase {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly businessMemberValidator?: IBusinessMemberValidator,
    private readonly staffOnboardingPort?: IStaffOnboardingPort,
  ) {}

  async execute(businessId: string, staffMemberId: string): Promise<void> {
    const staff = await this.staffRepository.findById(businessId, staffMemberId);
    if (!staff) {
      throw new ResourceNotFoundError('Staff member not found');
    }

    if (this.businessMemberValidator?.isSoleOwner) {
      const isSoleOwner = await this.businessMemberValidator.isSoleOwner(
        businessId,
        staff.businessMemberId,
      );
      if (isSoleOwner) {
        throw new ForbiddenError(
          'Cannot deactivate the sole business owner. Transfer ownership or assign another owner before deactivating this account.',
        );
      }
    }

    const deactivated = await this.staffRepository.deactivate(businessId, staffMemberId);

    if (!deactivated) {
      throw new ResourceNotFoundError('Staff member not found');
    }

    if (this.staffOnboardingPort?.suspendStaffAccess) {
      await this.staffOnboardingPort.suspendStaffAccess(businessId, staff.businessMemberId);
    } else if (this.staffOnboardingPort) {
      await this.staffOnboardingPort.revokePendingInvitation(businessId, staff.businessMemberId);
    }
  }
}
