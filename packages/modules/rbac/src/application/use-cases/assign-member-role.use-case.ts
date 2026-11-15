import type { BusinessMemberItem, IRbacRepository } from '../ports/rbac-repository.port.js';

export class AssignMemberRoleUseCase {
  constructor(private readonly rbacRepository: IRbacRepository) {}

  async execute(businessId: string, memberId: string, roleId: string): Promise<BusinessMemberItem> {
    return this.rbacRepository.assignMemberRole(businessId, memberId, roleId);
  }
}
