import type { IRbacRepository } from '../ports/rbac-repository.port.js';

export class DeleteCustomRoleUseCase {
  constructor(private readonly rbacRepository: IRbacRepository) {}

  async execute(roleId: string, businessId: string): Promise<void> {
    await this.rbacRepository.deleteCustomRole(roleId, businessId);
  }
}
