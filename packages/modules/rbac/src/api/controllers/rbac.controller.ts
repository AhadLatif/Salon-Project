import {
  getTenantContext,
  getUuidParam,
  respondOk,
  UnauthorizedError,
  validateBody,
} from '@salon/shared';
import type { NextFunction, Request, Response } from 'express';
import { toRoleResponse } from '../../application/presenters/role.presenter.js';
import type { AssignMemberRoleUseCase } from '../../application/use-cases/assign-member-role.use-case.js';
import type { CreateCustomRoleUseCase } from '../../application/use-cases/create-custom-role.use-case.js';
import type { DeleteCustomRoleUseCase } from '../../application/use-cases/delete-custom-role.use-case.js';
import type { GetBusinessMembersUseCase } from '../../application/use-cases/get-business-members.use-case.js';
import type { GetBusinessRolesUseCase } from '../../application/use-cases/get-business-roles.use-case.js';
import type { GetMyPermissionsUseCase } from '../../application/use-cases/get-my-permissions.use-case.js';
import type { GetPermissionsCatalogUseCase } from '../../application/use-cases/get-permissions-catalog.use-case.js';
import type { TransferOwnershipUseCase } from '../../application/use-cases/transfer-ownership.use-case.js';
import type { UpdateRolePermissionsUseCase } from '../../application/use-cases/update-role-permissions.use-case.js';
import { assignMemberRoleSchema } from '../dtos/assign-member-role.schema.js';
import { createRoleSchema } from '../dtos/create-role.schema.js';
import { transferOwnershipSchema } from '../dtos/transfer-ownership.schema.js';
import { updateRolePermissionsSchema } from '../dtos/update-role-permissions.schema.js';

export class RbacController {
  constructor(
    private readonly getPermissionsCatalogUseCase: GetPermissionsCatalogUseCase,
    private readonly getBusinessRolesUseCase: GetBusinessRolesUseCase,
    private readonly createCustomRoleUseCase: CreateCustomRoleUseCase,
    private readonly updateRolePermissionsUseCase: UpdateRolePermissionsUseCase,
    private readonly deleteCustomRoleUseCase: DeleteCustomRoleUseCase,
    private readonly getBusinessMembersUseCase: GetBusinessMembersUseCase,
    private readonly assignMemberRoleUseCase: AssignMemberRoleUseCase,
    private readonly getMyPermissionsUseCase: GetMyPermissionsUseCase,
    private readonly transferOwnershipUseCase: TransferOwnershipUseCase,
  ) {}

  /**
   * Returns the authenticated user's active role and effective permission codes for the business tenant.
   *
   * @http GET /api/v1/businesses/:id/me/permissions
   * @headers
   *   - Authorization: Bearer <accessToken>
   *   - x-business-id: <UUID>
   *
   * @flow
   *   Client -> authMiddleware -> tenantMiddleware
   *          -> RbacController.getMyPermissions
   *          -> GetMyPermissionsUseCase.execute(roleId, businessId)
   *
   * @returns 200 OK { success: true, data: { roleId, roleName, isOwner, permissions: string[] } }
   * @throws 401 Unauthorized
   * @throws 403 Forbidden
   */
  getMyPermissions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { businessId, roleId } = getTenantContext(req);
      const result = await this.getMyPermissionsUseCase.execute(roleId, businessId);

      respondOk(res, 200, result);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Returns the system-wide permissions catalog with human-readable descriptions and modules.
   *
   * @http GET /api/v1/rbac/permissions
   * @headers
   *   - Authorization: Bearer <accessToken>
   *
   * @flow
   *   Client -> authMiddleware
   *          -> RbacController.getPermissions
   *          -> GetPermissionsCatalogUseCase.execute
   *          -> RbacRepository.getPermissionsCatalog
   *
   * @returns 200 OK { success: true, data: { permissions: [ { code, name, description, module } ] }, meta: { total } }
   * @throws 401 Unauthorized
   */
  getPermissions = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const catalog = await this.getPermissionsCatalogUseCase.execute();

      respondOk(res, 200, { permissions: catalog }, { total: catalog.length });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Returns all custom and system roles defined for the authenticated business tenant.
   *
   * @http GET /api/v1/businesses/:businessId/roles
   * @headers
   *   - Authorization: Bearer <accessToken>
   *   - x-business-id: <UUID>
   * @params
   *   - :businessId (UUID)
   *
   * @flow
   *   Client -> authMiddleware -> tenantMiddleware
   *          -> RbacController.getRoles
   *          -> GetBusinessRolesUseCase.execute(businessId)
   *          -> RbacRepository.getBusinessRoles
   *
   * @returns 200 OK { success: true, data: { roles: [ ... ] }, meta: { total } }
   * @throws 401 Unauthorized
   * @throws 403 Forbidden (Cross-tenant access)
   */
  getRoles = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { businessId } = getTenantContext(req);

      const roles = await this.getBusinessRolesUseCase.execute(businessId);

      respondOk(res, 200, { roles: roles.map((r) => toRoleResponse(r)) }, { total: roles.length });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Creates a new custom role with assigned permission codes for the business tenant.
   *
   * @http POST /api/v1/businesses/:businessId/roles
   * @headers
   *   - Authorization: Bearer <accessToken>
   *   - x-business-id: <UUID>
   * @params
   *   - :businessId (UUID)
   * @body
   *   - name: string (1-100 chars)
   *   - description?: string
   *   - permissions: string[] (valid permission codes from the catalog)
   *
   * @flow
   *   Client -> authMiddleware -> tenantMiddleware -> requirePermission('rbac.manage')
   *          -> RbacController.createRole
   *          -> validateBody(createRoleSchema)
   *          -> CreateCustomRoleUseCase.execute
   *          -> RbacRepository.createCustomRole (transaction: role + role_permissions)
   *
   * @returns 201 Created { success: true, data: { role: { id, name, isSystem, permissions } }, meta: {} }
   * @throws 400 Bad Request (Invalid permission codes / validation error)
   * @throws 401 Unauthorized
   * @throws 403 Forbidden
   * @throws 409 Conflict (Role name already exists in this business)
   */
  createRole = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { businessId } = getTenantContext(req);
      const data = validateBody(createRoleSchema, req.body, 'Invalid role data');

      const role = await this.createCustomRoleUseCase.execute({
        businessId,
        name: data.name,
        description: data.description,
        permissionCodes: data.permissions,
      });

      respondOk(res, 201, { role: toRoleResponse(role) });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Updates permission allocations for an existing custom role.
   *
   * @http PUT /api/v1/businesses/:businessId/roles/:roleId/permissions
   * @headers
   *   - Authorization: Bearer <accessToken>
   *   - x-business-id: <UUID>
   * @params
   *   - :businessId (UUID)
   *   - :roleId (UUID)
   * @body
   *   - permissions: string[]
   *
   * @flow
   *   Client -> authMiddleware -> tenantMiddleware -> requirePermission('rbac.manage')
   *          -> RbacController.updateRolePermissions
   *          -> validateBody(updateRolePermissionsSchema)
   *          -> UpdateRolePermissionsUseCase.execute
   *          -> RbacRepository.updateRolePermissions (transaction: DELETE old + batch INSERT new)
   *
   * @returns 200 OK { success: true, data: { role: { ... } }, meta: {} }
   * @throws 400 Bad Request
   * @throws 403 Forbidden (Attempting to modify protected system role e.g. Owner)
   * @throws 404 Not Found (Role not found)
   */
  updateRolePermissions = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { businessId } = getTenantContext(req);
      const roleId = getUuidParam(req, 'roleId');
      const data = validateBody(updateRolePermissionsSchema, req.body, 'Invalid permissions array');

      const role = await this.updateRolePermissionsUseCase.execute(roleId, businessId, {
        name: data.name,
        description: data.description,
        permissionCodes: data.permissions,
      });

      respondOk(res, 200, { role: toRoleResponse(role) });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Deletes an existing custom role for the business tenant.
   *
   * @http DELETE /api/v1/businesses/:businessId/roles/:roleId
   * @headers
   *   - Authorization: Bearer <accessToken>
   *   - x-business-id: <UUID>
   * @params
   *   - :businessId (UUID)
   *   - :roleId (UUID)
   *
   * @flow
   *   Client -> authMiddleware -> tenantMiddleware -> requirePermission('rbac.manage')
   *          -> RbacController.deleteRole
   *          -> DeleteCustomRoleUseCase.execute
   *          -> RbacRepository.deleteCustomRole
   *
   * @returns 200 OK { success: true, data: { deleted: true }, meta: {} }
   * @throws 400 Bad Request (Cannot delete protected system role)
   * @throws 401 Unauthorized
   * @throws 403 Forbidden
   * @throws 404 Not Found (Role not found)
   */
  deleteRole = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { businessId } = getTenantContext(req);
      const roleId = getUuidParam(req, 'roleId');

      await this.deleteCustomRoleUseCase.execute(roleId, businessId);

      respondOk(res, 200, { deleted: true });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Returns all business members with their assigned roles and access statuses.
   *
   * @http GET /api/v1/businesses/:businessId/members
   * @headers
   *   - Authorization: Bearer <accessToken>
   *   - x-business-id: <UUID>
   * @params
   *   - :businessId (UUID)
   *
   * @flow
   *   Client -> authMiddleware -> tenantMiddleware -> requirePermission('rbac.manage')
   *          -> RbacController.getMembers
   *          -> GetBusinessMembersUseCase.execute
   *          -> RbacRepository.getBusinessMembers
   *
   * @returns 200 OK { success: true, data: { members: [ ... ] }, meta: { total: number } }
   * @throws 401 Unauthorized
   * @throws 403 Forbidden
   */
  getMembers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { businessId } = getTenantContext(req);
      const members = await this.getBusinessMembersUseCase.execute(businessId);
      respondOk(res, 200, { members }, { total: members.length });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Reassigns an RBAC role to a business member.
   *
   * @http PATCH /api/v1/businesses/:businessId/members/:memberId/role
   * @headers
   *   - Authorization: Bearer <accessToken>
   *   - x-business-id: <UUID>
   * @params
   *   - :businessId (UUID)
   *   - :memberId (UUID)
   * @body
   *   - roleId: string (UUID)
   *
   * @flow
   *   Client -> authMiddleware -> tenantMiddleware -> requirePermission('rbac.manage')
   *          -> RbacController.assignRole
   *          -> validateBody(assignMemberRoleSchema)
   *          -> AssignMemberRoleUseCase.execute
   *          -> RbacRepository.assignMemberRole
   *
   * @returns 200 OK { success: true, data: { member: { id, roleId, roleName, ... } }, meta: {} }
   * @throws 400 Bad Request
   * @throws 401 Unauthorized
   * @throws 403 Forbidden
   * @throws 404 Not Found (Member or role not found)
   */
  assignRole = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { businessId } = getTenantContext(req);
      const memberId = getUuidParam(req, 'memberId');
      const data = validateBody(
        assignMemberRoleSchema,
        req.body,
        'Invalid role assignment payload',
      );

      const member = await this.assignMemberRoleUseCase.execute(businessId, memberId, data.roleId);
      respondOk(res, 200, { member });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Transfers workspace ownership from the current owner to another active business member.
   *
   * @http POST /api/v1/businesses/:businessId/transfer-ownership
   * @headers
   *   - Authorization: Bearer <accessToken>
   *   - x-business-id: <UUID>
   * @params
   *   - :businessId (UUID)
   * @body
   *   - newOwnerMemberId: string (UUID)
   *
   * @flow
   *   Client -> authMiddleware -> tenantMiddleware
   *          -> RbacController.transferOwnership
   *          -> validateBody(transferOwnershipSchema)
   *          -> TransferOwnershipUseCase.execute
   *          -> RbacRepository.transferOwnership (transaction: verify owner -> reassign roles)
   *
   * @returns 200 OK { success: true, data: { message: string, newOwnerId: string }, meta: {} }
   * @throws 400 Bad Request
   * @throws 401 Unauthorized
   * @throws 403 Forbidden (Caller is not the current business owner)
   * @throws 404 Not Found (Target member not found)
   */
  transferOwnership = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { businessId } = getTenantContext(req);
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }
      const data = validateBody(
        transferOwnershipSchema,
        req.body,
        'Invalid transfer ownership payload',
      );

      const result = await this.transferOwnershipUseCase.execute(
        businessId,
        req.user.userId,
        data.newOwnerMemberId,
      );

      respondOk(res, 200, result);
    } catch (error) {
      next(error);
    }
  };
}
