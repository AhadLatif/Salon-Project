import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import type { IStaffOnboardingPort, StaffAccessMetadata } from '../ports/staff-onboarding.port.js';
import type { IStaffRepository, UpdateStaffMemberData } from '../ports/staff-repository.port.js';
import type { EnrichedStaffMember } from '../presenters/staff-member.presenter.js';

export interface UpdateStaffMemberInput extends UpdateStaffMemberData {
  email?: string | null | undefined;
  roleId?: string | null | undefined;
}

export class UpdateStaffMemberUseCase {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly staffOnboardingPort?: IStaffOnboardingPort,
  ) {}

  async execute(
    businessId: string,
    staffMemberId: string,
    data: UpdateStaffMemberInput,
  ): Promise<EnrichedStaffMember> {
    const existingStaff = await this.staffRepository.findById(businessId, staffMemberId);
    if (!existingStaff) {
      throw new ResourceNotFoundError('Staff member not found');
    }

    const { email, roleId, ...profileData } = data;

    if (existingStaff.status === 'inactive' && profileData.status !== 'active') {
      if (email !== undefined || roleId !== undefined) {
        throw new ConflictError(
          'Cannot modify login credentials or invite an archived team member. Please reactivate them first.',
        );
      }
    }

    const targetDisplayName = profileData.displayName ?? existingStaff.displayName;

    let access: StaffAccessMetadata | undefined;
    if (this.staffOnboardingPort && (email !== undefined || roleId !== undefined)) {
      access =
        (await this.staffOnboardingPort.upgradeOrUpdateStaffAccess({
          businessId,
          businessMemberId: existingStaff.businessMemberId,
          inviteeName: targetDisplayName,
          email,
          roleId,
        })) ?? undefined;
    }

    if (profileData.status === 'active' && this.staffOnboardingPort?.restoreStaffAccess) {
      await this.staffOnboardingPort.restoreStaffAccess(businessId, existingStaff.businessMemberId);
    }

    const staff = await this.staffRepository.update(businessId, staffMemberId, profileData);
    if (!staff) {
      throw new ResourceNotFoundError('Staff member not found');
    }

    if (!access && this.staffOnboardingPort) {
      const metadataMap = await this.staffOnboardingPort.getMembersAccessMetadata(businessId, [
        staff.businessMemberId,
      ]);
      access = metadataMap.get(staff.businessMemberId);
    }

    return {
      ...staff,
      access,
    };
  }
}
