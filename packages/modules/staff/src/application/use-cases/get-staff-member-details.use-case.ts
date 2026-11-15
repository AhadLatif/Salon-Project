import { ResourceNotFoundError } from '@salon/shared';
import type { IStaffOnboardingPort } from '../ports/staff-onboarding.port.js';
import type { IStaffRepository } from '../ports/staff-repository.port.js';
import type { EnrichedStaffMemberDetails } from '../presenters/staff-member.presenter.js';

export class GetStaffMemberDetailsUseCase {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly staffOnboardingPort?: IStaffOnboardingPort,
  ) {}

  async execute(businessId: string, staffMemberId: string): Promise<EnrichedStaffMemberDetails> {
    const staff = await this.staffRepository.findById(businessId, staffMemberId);

    if (!staff) {
      throw new ResourceNotFoundError('Staff member not found');
    }

    const [branchAssignments, serviceAssignments, workSchedules, metadataMap] = await Promise.all([
      this.staffRepository.getBranchAssignments(businessId, staffMemberId),
      this.staffRepository.getServiceAssignments(businessId, staffMemberId),
      this.staffRepository.getWorkSchedules(businessId, staffMemberId),
      this.staffOnboardingPort
        ? this.staffOnboardingPort.getMembersAccessMetadata(businessId, [staff.businessMemberId])
        : Promise.resolve(undefined),
    ]);

    return {
      ...staff,
      access: metadataMap?.get(staff.businessMemberId),
      branchAssignments,
      serviceAssignments,
      workSchedules,
    };
  }
}
