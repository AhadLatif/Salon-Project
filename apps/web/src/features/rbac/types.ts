export interface Permission {
  id: string;
  code: string;
  module: string;
  name: string;
  description: string | null;
}

export interface Role {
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

export interface CreateRoleInput {
  name: string;
  description?: string | null;
  permissions?: string[];
}

export interface UpdateRolePermissionsInput {
  name?: string | undefined;
  description?: string | null | undefined;
  permissions: string[];
}

export type UpdateRoleInput = UpdateRolePermissionsInput;

export interface PermissionsByModule {
  module: string;
  permissions: Permission[];
}

export interface BusinessMember {
  id: string;
  businessId: string;
  userId: string | null;
  roleId: string;
  roleName: string;
  isSystemRole: boolean;
  joinedAt: string;
}

export interface MyPermissions {
  roleId: string;
  roleName: string;
  isOwner: boolean;
  permissions: string[];
}
