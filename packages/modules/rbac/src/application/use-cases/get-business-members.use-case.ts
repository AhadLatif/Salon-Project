import type { BusinessMemberItem, IRbacRepository } from '../ports/rbac-repository.port.js';

export class GetBusinessMembersUseCase {
  constructor(private readonly rbacRepository: IRbacRepository) {}

  async execute(businessId: string): Promise<BusinessMemberItem[]> {
    return this.rbacRepository.getBusinessMembers(businessId);
  }
}
