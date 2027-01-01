import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import type { IStaffMediaPort } from '../ports/staff-media.port.js';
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
    private readonly staffMediaPort?: IStaffMediaPort,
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

    let resolvedAvatarUrl: string | null | undefined;
    if (typeof profileData.avatarMediaId === 'string') {
      if (!this.staffMediaPort) {
        throw new Error(
          'Security/wiring misconfiguration: mediaPort is required to validate staff avatarMediaId.',
        );
      }
      const avatarMedia = await this.staffMediaPort.assertTenantMediaAvailable(
        businessId,
        profileData.avatarMediaId,
      );
      resolvedAvatarUrl = avatarMedia.url;
    } else if (profileData.avatarMediaId === null) {
      resolvedAvatarUrl = null;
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

    const needsAccessFetch = !access && Boolean(this.staffOnboardingPort);
    const needsAvatarFetch =
      resolvedAvatarUrl === undefined && Boolean(staff.avatarMediaId && this.staffMediaPort);

    const [metadataMap, mediaMap] = await Promise.all([
      needsAccessFetch && this.staffOnboardingPort
        ? this.staffOnboardingPort.getMembersAccessMetadata(businessId, [staff.businessMemberId])
        : Promise.resolve(undefined),
      needsAvatarFetch && staff.avatarMediaId && this.staffMediaPort
        ? this.staffMediaPort.getTenantMediaByIds(businessId, [staff.avatarMediaId])
        : Promise.resolve(undefined),
    ]);

    if (!access && metadataMap) {
      access = metadataMap.get(staff.businessMemberId);
    }

    const avatarUrl =
      resolvedAvatarUrl !== undefined
        ? resolvedAvatarUrl
        : staff.avatarMediaId
          ? (mediaMap?.get(staff.avatarMediaId)?.url ?? null)
          : null;

    return {
      ...staff,
      avatarUrl,
      access,
    };
  }
}
