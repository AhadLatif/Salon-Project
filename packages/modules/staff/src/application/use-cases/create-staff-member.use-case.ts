import { ForbiddenError } from '@salon/shared';
import type { IBusinessMemberValidator } from '../ports/business-member-validator.port.js';
import type { IStaffMediaPort } from '../ports/staff-media.port.js';
import type { IStaffOnboardingPort } from '../ports/staff-onboarding.port.js';
import type { CreateStaffMemberData, IStaffRepository } from '../ports/staff-repository.port.js';
import type { EnrichedStaffMember } from '../presenters/staff-member.presenter.js';

export class CreateStaffMemberUseCase {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly businessMemberValidator: IBusinessMemberValidator,
    private readonly staffOnboardingPort?: IStaffOnboardingPort,
    private readonly staffMediaPort?: IStaffMediaPort,
  ) {}

  async execute(data: CreateStaffMemberData): Promise<EnrichedStaffMember> {
    // Cross-tenant IDOR guard: the businessMemberId must belong to THIS business
    const memberExists = await this.businessMemberValidator.isBusinessMemberInBusiness(
      data.businessId,
      data.businessMemberId,
    );

    if (!memberExists) {
      throw new ForbiddenError(
        'Invalid business member ID or member does not belong to this business',
      );
    }

    let avatarUrl: string | null = null;
    if (typeof data.avatarMediaId === 'string') {
      if (!this.staffMediaPort) {
        throw new Error(
          'Security/wiring misconfiguration: mediaPort is required to validate staff avatarMediaId.',
        );
      }
      const avatarMedia = await this.staffMediaPort.assertTenantMediaAvailable(
        data.businessId,
        data.avatarMediaId,
      );
      avatarUrl = avatarMedia.url;
    }

    const staff = await this.staffRepository.create(data);

    if (!this.staffOnboardingPort) {
      return {
        ...staff,
        avatarUrl,
      };
    }

    const metadataMap = await this.staffOnboardingPort.getMembersAccessMetadata(data.businessId, [
      staff.businessMemberId,
    ]);

    return {
      ...staff,
      avatarUrl,
      access: metadataMap.get(staff.businessMemberId),
    };
  }
}
