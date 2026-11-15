import { ApiError, partnerApi, unwrap } from '@/lib/api-client';
import type {
  BusinessMember,
  CreateRoleInput,
  MyPermissions,
  Permission,
  Role,
  UpdateRolePermissionsInput,
} from './types';

export class RbacApiError extends ApiError {
  constructor(status: number, message: string, details?: Record<string, string>) {
    super(status, message, details);
    this.name = 'RbacApiError';
  }
}

// ? how often does it fetch the whole catalog, persmissions, roles,  or does it cache them for a session ?
/**
 * Fetches the system-wide permissions catalog across all workspace modules.
 */
export async function fetchPermissionsCatalog(signal?: AbortSignal): Promise<Permission[]> {
  const res = await partnerApi.GET('/api/v1/businesses/permissions/catalog', {
    signal,
  });
  const data = unwrap<{ permissions: Permission[] }>(res, RbacApiError);
  return data.permissions ?? [];
}

/**
 * Fetches the authenticated user's role and effective permissions for the specified business tenant.
 */
export async function fetchMyPermissions(
  businessId: string,
  signal?: AbortSignal,
): Promise<MyPermissions> {
  const res = await partnerApi.GET('/api/v1/businesses/{businessId}/me/permissions', {
    params: { path: { businessId } },
    signal,
  });
  return unwrap<MyPermissions>(res, RbacApiError);
}

/**
 * Fetches all roles defined for the specified business tenant.
 */
export async function fetchBusinessRoles(
  businessId: string,
  signal?: AbortSignal,
): Promise<Role[]> {
  const res = await partnerApi.GET('/api/v1/businesses/{businessId}/roles', {
    params: { path: { businessId } },
    signal,
  });
  const data = unwrap<{ roles: Role[] }>(res, RbacApiError);
  return data.roles ?? [];
}

/**
 * Fetches a single role by ID from the business tenant role list.
 */
export async function fetchRoleById(
  businessId: string,
  roleId: string,
  signal?: AbortSignal,
): Promise<Role> {
  const roles = await fetchBusinessRoles(businessId, signal);
  const found = roles.find((r) => r.id === roleId);
  if (!found) {
    throw new RbacApiError(404, `Role with ID "${roleId}" not found in this business.`);
  }
  return found;
}

/**
 * Creates a new custom role with assigned permission codes.
 */
export async function createCustomRole(
  businessId: string,
  payload: CreateRoleInput,
): Promise<Role> {
  const res = await partnerApi.POST('/api/v1/businesses/{businessId}/roles', {
    params: { path: { businessId } },
    body: {
      name: payload.name,
      description: payload.description ?? null,
      permissions: payload.permissions ?? [],
    },
  });
  const data = unwrap<{ role: Role }>(res, RbacApiError);
  return data.role;
}

/**
 * Updates the permission allocation matrix and details for an existing role.
 */
export async function updateRolePermissions(
  businessId: string,
  roleId: string,
  payload: UpdateRolePermissionsInput,
): Promise<Role> {
  const res = await partnerApi.PATCH('/api/v1/businesses/{businessId}/roles/{roleId}', {
    params: { path: { businessId, roleId } },
    body: {
      name: payload.name,
      description: payload.description,
      permissions: payload.permissions,
    },
  });
  const data = unwrap<{ role: Role }>(res, RbacApiError);
  return data.role;
}

/**
 * Deletes an existing custom role for the business tenant.
 */
export async function deleteCustomRole(businessId: string, roleId: string): Promise<boolean> {
  const res = await partnerApi.DELETE('/api/v1/businesses/{businessId}/roles/{roleId}', {
    params: { path: { businessId, roleId } },
  });
  const data = unwrap<{ deleted: boolean }>(res, RbacApiError);
  return Boolean(data.deleted);
}

/**
 * Fetches all business members with their assigned permission roles.
 */
export async function fetchBusinessMembers(
  businessId: string,
  signal?: AbortSignal,
): Promise<BusinessMember[]> {
  const res = await partnerApi.GET('/api/v1/businesses/{businessId}/members', {
    params: { path: { businessId } },
    signal,
  });
  const data = unwrap<{ members: BusinessMember[] }>(res, RbacApiError);
  return data.members ?? [];
}

/**
 * Assigns a permission role to a business member.
 */
export async function assignMemberRole(
  businessId: string,
  memberId: string,
  roleId: string,
): Promise<BusinessMember> {
  const res = await partnerApi.PATCH('/api/v1/businesses/{businessId}/members/{memberId}/role', {
    params: { path: { businessId, memberId } },
    body: { roleId },
  });
  const data = unwrap<{ member: BusinessMember }>(res, RbacApiError);
  return data.member;
}

/**
 * Transfers workspace ownership from the current owner to another active business member.
 */
export async function transferOwnershipRequest(
  businessId: string,
  newOwnerMemberId: string,
): Promise<{ newOwner: BusinessMember; formerOwner: BusinessMember }> {
  const res = await partnerApi.POST('/api/v1/businesses/{businessId}/transfer-ownership', {
    params: { path: { businessId } },
    body: { newOwnerMemberId },
  });
  return unwrap<{ newOwner: BusinessMember; formerOwner: BusinessMember }>(res, RbacApiError);
}
