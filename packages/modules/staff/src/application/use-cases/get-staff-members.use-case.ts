import type { StaffMemberEntity } from '../../domain/entities/staff-member.entity.js';
import type { IBranchValidator } from '../ports/branch-validator.port.js';
import type { IServiceValidator } from '../ports/service-validator.port.js';
import type { IStaffOnboardingPort } from '../ports/staff-onboarding.port.js';
import type { IStaffRepository, StaffMembersFilter } from '../ports/staff-repository.port.js';
import type { EnrichedStaffMember } from '../presenters/staff-member.presenter.js';

export class GetStaffMembersUseCase {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly staffOnboardingPort?: IStaffOnboardingPort,
    private readonly branchValidator?: IBranchValidator,
    private readonly serviceValidator?: IServiceValidator,
  ) {}

  /**
   * Idempotently ensures the business Owner has an active `staff_members` profile so the creator
   * of a salon automatically appears in Team Members, can be assigned to services, and can be
   * booked on the calendar without manual self-onboarding.
   *
   * If the auto-provisioned Owner profile has no branch or service allocations yet (e.g. right
   * after completing the onboarding wizard where branches and starter services are created after
   * the business), links the Owner to the business's active branches and starter services.
   */
  async ensureOwnerStaffProfile(businessId: string): Promise<void> {
    if (
      !this.staffOnboardingPort?.getOwnerStaffBootstrap ||
      !this.staffRepository.findAnyByBusinessMemberId
    ) {
      return;
    }

    const ownerBootstrap = await this.staffOnboardingPort.getOwnerStaffBootstrap(businessId);
    if (!ownerBootstrap) return;

    let ownerStaff = await this.staffRepository.findAnyByBusinessMemberId(
      businessId,
      ownerBootstrap.businessMemberId,
    );

    if (!ownerStaff) {
      try {
        ownerStaff = await this.staffRepository.create({
          businessId,
          businessMemberId: ownerBootstrap.businessMemberId,
          displayName: ownerBootstrap.displayName,
          jobTitle: 'Owner',
          employmentType: 'full_time',
        });
      } catch {
        ownerStaff = await this.staffRepository.findAnyByBusinessMemberId(
          businessId,
          ownerBootstrap.businessMemberId,
        );
      }
    }

    if (!ownerStaff || ownerStaff.status !== 'active' || ownerStaff.jobTitle !== 'Owner') {
      return;
    }

    // Seed initial branch & service allocations for the auto-provisioned Owner profile
    // if none exist yet so both the Team Editor and Service Editor reflect the Owner's assignments.
    if (this.branchValidator?.getActiveBranchIds) {
      const existingBranches = await this.staffRepository.getBranchAssignments(
        businessId,
        ownerStaff.id,
      );
      if (existingBranches.length === 0) {
        const activeBranchIds = await this.branchValidator.getActiveBranchIds(businessId);
        for (let i = 0; i < activeBranchIds.length; i++) {
          const branchId = activeBranchIds[i];
          if (!branchId) continue;
          try {
            await this.staffRepository.assignToBranch(businessId, ownerStaff.id, branchId, i === 0);
          } catch {
            // Ignore concurrent branch assignment race
          }
        }
      }
    }

    if (this.serviceValidator?.getActiveServiceIds) {
      const existingServices = await this.staffRepository.getServiceAssignments(
        businessId,
        ownerStaff.id,
      );
      if (existingServices.length === 0) {
        const activeServiceIds = await this.serviceValidator.getActiveServiceIds(businessId);
        for (const serviceId of activeServiceIds) {
          try {
            await this.staffRepository.assignService(businessId, ownerStaff.id, serviceId, {
              isBookable: true,
            });
          } catch {
            // Ignore concurrent service assignment race
          }
        }
      }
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
    await this.ensureOwnerStaffProfile(businessId);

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
