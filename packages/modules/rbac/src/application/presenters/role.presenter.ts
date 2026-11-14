import type { RoleEntity } from '../../domain/entities/role.entity.js';

/**
 * Public response format for salon access roles.
 * Acts as an explicit allow-list and formats dates to ISO strings for reliable JSON responses.
 */
export interface RoleResponse {
  id: string;
  businessId: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  displayOrder: number;
  permissions: string[];
  createdAt: string;
  updatedAt: string;
}

export function toRoleResponse(role: RoleEntity): RoleResponse {
  return {
    id: role.id,
    businessId: role.businessId,
    name: role.name,
    description: role.description,
    isSystem: role.isSystem,
    displayOrder: role.displayOrder,
    permissions: role.permissions,
    createdAt: role.createdAt.toISOString(),
    updatedAt: role.updatedAt.toISOString(),
  };
}
