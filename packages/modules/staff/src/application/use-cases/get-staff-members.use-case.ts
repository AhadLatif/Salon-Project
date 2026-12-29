import type { StaffMemberEntity } from '../../domain/entities/staff-member.entity.js';
import type { IStaffOnboardingPort } from '../ports/staff-onboarding.port.js';
import type { IStaffRepository, StaffMembersFilter } from '../ports/staff-repository.port.js';
import type { EnrichedStaffMember } from '../presenters/staff-member.presenter.js';

export class GetStaffMembersUseCase {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly staffOnboardingPort?: IStaffOnboardingPort,
  ) {}

  /** Provisions the owner's staff profile during business creation. Assignments are explicit. */
  async ensureOwnerStaffProfile(businessId: string): Promise<void> {
    if (
      !this.staffOnboardingPort?.getOwnerStaffBootstrap ||
      !this.staffRepository.findAnyByBusinessMemberId
    ) {
      return;
    }

    const owner = await this.staffOnboardingPort.getOwnerStaffBootstrap(businessId);
    if (!owner) return;

    const existing = await this.staffRepository.findAnyByBusinessMemberId(
      businessId,
      owner.businessMemberId,
    );
    if (existing) return;

    try {
      await this.staffRepository.create({
        businessId,
        businessMemberId: owner.businessMemberId,
        displayName: owner.displayName,
        jobTitle: 'Owner',
        employmentType: 'full_time',
      });
    } catch (error) {
      const concurrentProfile = await this.staffRepository.findAnyByBusinessMemberId(
        businessId,
        owner.businessMemberId,
      );
      if (!concurrentProfile) throw error;
    }
  }

  async findByBusinessMemberId(
    businessId: string,
    businessMemberId: string,
  ): Promise<StaffMemberEntity | null> {
    if (!this.staffRepository.findAnyByBusinessMemberId) {
      return null;
    }
    return await this.staffRepository.findAnyByBusinessMemberId(businessId, businessMemberId);
  }

  async execute(businessId: string, filter?: StaffMembersFilter): Promise<EnrichedStaffMember[]> {
    const [staffList, assignments] = await Promise.all([
      this.staffRepository.findAllByBusinessId(businessId, filter),
      this.staffRepository.getStaffAssignmentsSummary
        ? this.staffRepository.getStaffAssignmentsSummary(businessId)
        : Promise.resolve(null),
    ]);

    if (staffList.length === 0) {
      return [];
    }

    const metadataMap = this.staffOnboardingPort
      ? await this.staffOnboardingPort.getMembersAccessMetadata(
          businessId,
          staffList.map((member) => member.businessMemberId),
        )
      : undefined;

    return staffList.map((member) => ({
      ...member,
      access: metadataMap?.get(member.businessMemberId),
      branchIds: assignments?.branchIdsByStaff.get(member.id) ?? [],
      serviceIds: assignments?.serviceIdsByStaff.get(member.id) ?? [],
    }));
  }
}
