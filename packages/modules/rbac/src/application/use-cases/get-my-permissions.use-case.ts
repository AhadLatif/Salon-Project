import type { IRbacRepository, UserPermissionsResult } from '../ports/rbac-repository.port.js';

export class GetMyPermissionsUseCase {
  constructor(private readonly rbacRepository: IRbacRepository) {}

  async execute(roleId: string, businessId: string): Promise<UserPermissionsResult> {
    return this.rbacRepository.getUserPermissions(roleId, businessId);
  }
}
