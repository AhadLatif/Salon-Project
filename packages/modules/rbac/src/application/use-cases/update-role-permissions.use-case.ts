import { ResourceNotFoundError } from '@salon/shared';
import type { RoleEntity } from '../../domain/entities/role.entity.js';
import type { IRbacRepository, UpdateRoleData } from '../ports/rbac-repository.port.js';

export class UpdateRolePermissionsUseCase {
  constructor(private readonly rbacRepository: IRbacRepository) {}

  async execute(
    roleId: string,
    businessId: string,
    data: UpdateRoleData | string[],
  ): Promise<RoleEntity> {
    const payload: UpdateRoleData = Array.isArray(data) ? { permissionCodes: data } : data;

    const updatedRole = await this.rbacRepository.updateRolePermissions(
      roleId,
      businessId,
      payload,
    );

    if (!updatedRole) {
      throw new ResourceNotFoundError('Role not found or does not belong to this business.');
    }

    return updatedRole;
  }
}
