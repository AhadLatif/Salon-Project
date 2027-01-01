import type { IRbacRepository } from '../ports/rbac-repository.port.js';

export interface IRbacQueryService {
  hasPermission(businessId: string, roleId: string, permissionCode: string): Promise<boolean>;
  isOwner(businessId: string, roleId: string): Promise<boolean>;
}

/**
 * Pure read-only RBAC authorization query service for cross-module consumers.
 * Exposes tenant-scoped role/permission checks without leaking repository or write capabilities.
 */
export class RbacQueryService implements IRbacQueryService {
  constructor(private readonly rbacRepository: IRbacRepository) {}

  async hasPermission(
    businessId: string,
    roleId: string,
    permissionCode: string,
  ): Promise<boolean> {
    return this.rbacRepository.hasPermission(roleId, businessId, permissionCode);
  }

  async isOwner(businessId: string, roleId: string): Promise<boolean> {
    return this.rbacRepository.isOwner(roleId, businessId);
  }
}
