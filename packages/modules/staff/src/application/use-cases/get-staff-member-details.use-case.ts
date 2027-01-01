import { ResourceNotFoundError } from '@salon/shared';
import type { IStaffMediaPort } from '../ports/staff-media.port.js';
import type { IStaffOnboardingPort } from '../ports/staff-onboarding.port.js';
import type { IStaffRepository } from '../ports/staff-repository.port.js';
import type { EnrichedStaffMemberDetails } from '../presenters/staff-member.presenter.js';

export class GetStaffMemberDetailsUseCase {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly staffOnboardingPort?: IStaffOnboardingPort,
    private readonly staffMediaPort?: IStaffMediaPort,
  ) {}

  async execute(businessId: string, staffMemberId: string): Promise<EnrichedStaffMemberDetails> {
    const staff = await this.staffRepository.findById(businessId, staffMemberId);

    if (!staff) {
      throw new ResourceNotFoundError('Staff member not found');
    }

    const [branchAssignments, serviceAssignments, workSchedules, metadataMap, mediaMap] =
      await Promise.all([
        this.staffRepository.getBranchAssignments(businessId, staffMemberId),
        this.staffRepository.getServiceAssignments(businessId, staffMemberId),
        this.staffRepository.getWorkSchedules(businessId, staffMemberId),
        this.staffOnboardingPort
          ? this.staffOnboardingPort.getMembersAccessMetadata(businessId, [staff.businessMemberId])
          : Promise.resolve(undefined),
        staff.avatarMediaId && this.staffMediaPort
          ? this.staffMediaPort.getTenantMediaByIds(businessId, [staff.avatarMediaId])
          : Promise.resolve(undefined),
      ]);

    return {
      ...staff,
      avatarUrl: staff.avatarMediaId ? (mediaMap?.get(staff.avatarMediaId)?.url ?? null) : null,
      access: metadataMap?.get(staff.businessMemberId),
      branchAssignments,
      serviceAssignments,
      workSchedules,
    };
  }
}
