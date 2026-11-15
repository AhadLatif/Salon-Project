import type { RoleEntity } from '../../domain/entities/role.entity.js';

export interface PermissionItem {
  id: string;
  code: string;
  module: string;
  name: string;
  description: string | null;
}

export interface CreateRoleData {
  businessId: string;
  name: string;
  description?: string | null | undefined;
  permissionCodes?: string[] | undefined;
}

export interface UpdateRoleData {
  name?: string | undefined;
  description?: string | null | undefined;
  permissionCodes: string[];
}

export interface BusinessMemberItem {
  id: string;
  businessId: string;
  userId: string | null;
  roleId: string;
  roleName: string;
  isSystemRole: boolean;
  status: 'active' | 'invited' | 'schedule_only';
  joinedAt: Date;
}

export interface UserPermissionsResult {
  roleId: string;
  roleName: string;
  isOwner: boolean;
  permissions: string[];
}

export interface TransferOwnershipResult {
  newOwner: BusinessMemberItem;
  formerOwner: BusinessMemberItem;
}

export interface IRbacRepository {
  getAllPermissions(): Promise<PermissionItem[]>;
  getBusinessRoles(businessId: string): Promise<RoleEntity[]>;
  createCustomRole(data: CreateRoleData): Promise<RoleEntity>;
  updateRolePermissions(
    roleId: string,
    businessId: string,
    data: UpdateRoleData,
  ): Promise<RoleEntity | null>;
  deleteCustomRole(roleId: string, businessId: string): Promise<void>;
  hasPermission(roleId: string, businessId: string, permissionCode: string): Promise<boolean>;
  isOwner(roleId: string, businessId: string): Promise<boolean>;
  getUserPermissions(roleId: string, businessId: string): Promise<UserPermissionsResult>;
  getBusinessMembers(businessId: string): Promise<BusinessMemberItem[]>;
  assignMemberRole(
    businessId: string,
    memberId: string,
    roleId: string,
  ): Promise<BusinessMemberItem>;
  transferOwnership(
    businessId: string,
    currentOwnerUserId: string,
    newOwnerMemberId: string,
  ): Promise<TransferOwnershipResult>;
}
