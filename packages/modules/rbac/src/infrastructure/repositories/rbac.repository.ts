import {
  businessMembers,
  businessRolePermissions,
  businessRoles,
  type db,
  permissions,
} from '@salon/database';
import {
  ConflictError,
  DEFAULT_SYSTEM_ROLES,
  ForbiddenError,
  handleUniqueConstraint,
  OWNER_ROLE_NAME,
  ResourceNotFoundError,
  ValidationError,
} from '@salon/shared';
import { and, eq, inArray } from 'drizzle-orm';
import type {
  BusinessMemberItem,
  CreateRoleData,
  IRbacRepository,
  PermissionItem,
  TransferOwnershipResult,
  UpdateRoleData,
  UserPermissionsResult,
} from '../../application/ports/rbac-repository.port.js';
import type { RoleEntity } from '../../domain/entities/role.entity.js';

export class RbacRepository implements IRbacRepository {
  constructor(private readonly database: typeof db) {}

  async getAllPermissions(): Promise<PermissionItem[]> {
    const rows = await this.database.select().from(permissions);
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      module: r.module,
      name: r.name,
      description: r.description,
    }));
  }

  /**
   * Automatically provisions missing standard system roles (No access, Basic, Low, Medium, High, Owner)
   * for the business tenant so default permission tiers are always available.
   */
  private async ensureDefaultRoles(businessId: string): Promise<void> {
    const existingRoles = await this.database
      .select({ id: businessRoles.id, name: businessRoles.name, isSystem: businessRoles.isSystem })
      .from(businessRoles)
      .where(eq(businessRoles.businessId, businessId));

    const existingNames = new Set(existingRoles.map((r) => r.name.toLowerCase()));

    const missingPresets = DEFAULT_SYSTEM_ROLES.filter(
      (preset) => !existingNames.has(preset.name.toLowerCase()),
    );

    const allPerms = await this.database
      .select({ id: permissions.id, code: permissions.code })
      .from(permissions);
    const permMap = new Map(allPerms.map((p) => [p.code, p.id]));

    for (const preset of missingPresets) {
      try {
        await this.database.transaction(async (tx) => {
          const [insertedRole] = await tx
            .insert(businessRoles)
            .values({
              businessId,
              name: preset.name,
              description: preset.description,
              isSystem: true,
              displayOrder: preset.displayOrder,
            })
            .onConflictDoNothing({ target: [businessRoles.businessId, businessRoles.name] })
            .returning();

          if (!insertedRole) return;

          if (preset.permissions.length > 0) {
            const rolePermRows: { roleId: string; permissionId: string }[] = [];
            for (const code of preset.permissions) {
              const permId = permMap.get(code);
              if (permId) {
                rolePermRows.push({ roleId: insertedRole.id, permissionId: permId });
              }
            }
            if (rolePermRows.length > 0) {
              await tx.insert(businessRolePermissions).values(rolePermRows).onConflictDoNothing();
            }
          }
        });
      } catch (_err) {
        // Ignored on concurrent insertion
      }
    }

    // Backfill default permissions for any existing system role (e.g. 'Basic' provisioned during
    // staff onboarding before getBusinessRoles ran) that currently has 0 permissions linked.
    for (const existingRole of existingRoles) {
      if (!existingRole.isSystem) continue;
      const preset = DEFAULT_SYSTEM_ROLES.find(
        (p) => p.name.toLowerCase() === existingRole.name.toLowerCase(),
      );
      if (!preset || preset.permissions.length === 0) continue;

      const [hasPerm] = await this.database
        .select({ roleId: businessRolePermissions.roleId })
        .from(businessRolePermissions)
        .where(eq(businessRolePermissions.roleId, existingRole.id))
        .limit(1);

      if (!hasPerm) {
        const rolePermRows: { roleId: string; permissionId: string }[] = [];
        for (const code of preset.permissions) {
          const permId = permMap.get(code);
          if (permId) {
            rolePermRows.push({ roleId: existingRole.id, permissionId: permId });
          }
        }
        if (rolePermRows.length > 0) {
          await this.database
            .insert(businessRolePermissions)
            .values(rolePermRows)
            .onConflictDoNothing();
        }
      }
    }
  }

  async getBusinessRoles(businessId: string): Promise<RoleEntity[]> {
    await this.ensureDefaultRoles(businessId);

    const roleRows = await this.database
      .select()
      .from(businessRoles)
      .where(eq(businessRoles.businessId, businessId));

    if (roleRows.length === 0) return [];

    const roleIds = roleRows.map((r) => r.id);

    const rolePermRows = await this.database
      .select({
        roleId: businessRolePermissions.roleId,
        code: permissions.code,
      })
      .from(businessRolePermissions)
      .innerJoin(permissions, eq(businessRolePermissions.permissionId, permissions.id))
      .where(inArray(businessRolePermissions.roleId, roleIds));

    const rolePermMap = new Map<string, string[]>();
    for (const r of rolePermRows) {
      const existing = rolePermMap.get(r.roleId) ?? [];
      existing.push(r.code);
      rolePermMap.set(r.roleId, existing);
    }

    // Owner role possesses 100% bypass authority across the entire permissions catalog
    const allPermRows = await this.database.select({ code: permissions.code }).from(permissions);
    const allPermCodes = allPermRows.map((p) => p.code);

    const entities: RoleEntity[] = roleRows.map((r) => {
      const isOwnerRole = r.isSystem && r.name.toLowerCase() === OWNER_ROLE_NAME.toLowerCase();
      return {
        id: r.id,
        businessId: r.businessId,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        displayOrder: r.displayOrder,
        permissions: isOwnerRole ? allPermCodes : (rolePermMap.get(r.id) ?? []),
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      };
    });

    return entities.sort((a, b) => {
      if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder;
      if (a.isSystem && !b.isSystem) return -1;
      if (!a.isSystem && b.isSystem) return 1;
      return a.name.localeCompare(b.name);
    });
  }

  /**
   * Creates a custom business role and links permission codes inside a single transaction.
   *
   * Transaction Invariants:
   * 1. Inserts the `business_roles` record (`isSystem: false`).
   * 2. Validates that all supplied `permissionCodes` exist in the master catalog.
   * 3. Batch inserts mapping rows in `business_role_permissions`.
   * 4. Automatically catches name collisions and maps them to a domain `ConflictError`.
   */
  async createCustomRole(data: CreateRoleData): Promise<RoleEntity> {
    try {
      return await this.database.transaction(async (tx) => {
        const [newRole] = await tx
          .insert(businessRoles)
          .values({
            businessId: data.businessId,
            name: data.name,
            description: data.description,
            isSystem: false,
          })
          .returning();

        if (!newRole) {
          throw new Error('Failed to create role.');
        }

        const assignedPerms: string[] = [];

        if (data.permissionCodes && data.permissionCodes.length > 0) {
          const uniqueCodes = [...new Set(data.permissionCodes)];

          const matchingPerms = await tx
            .select({ id: permissions.id, code: permissions.code })
            .from(permissions)
            .where(inArray(permissions.code, uniqueCodes));

          if (matchingPerms.length !== uniqueCodes.length) {
            throw new ValidationError('Unknown permission codes provided.', {
              permissions: 'One or more provided permission codes are invalid.',
            });
          }

          if (matchingPerms.length > 0) {
            await tx.insert(businessRolePermissions).values(
              matchingPerms.map((p) => ({
                roleId: newRole.id,
                permissionId: p.id,
              })),
            );
            assignedPerms.push(...matchingPerms.map((p) => p.code));
          }
        }

        return {
          id: newRole.id,
          businessId: newRole.businessId,
          name: newRole.name,
          description: newRole.description,
          isSystem: newRole.isSystem,
          displayOrder: newRole.displayOrder,
          permissions: assignedPerms,
          createdAt: newRole.createdAt,
          updatedAt: newRole.updatedAt,
        };
      });
    } catch (error) {
      handleUniqueConstraint(error, {
        uq_business_roles_name: 'Role name already exists for this business.',
        business_roles: 'Role name already exists for this business.',
      });
    }
  }

  async updateRolePermissions(
    roleId: string,
    businessId: string,
    data: UpdateRoleData,
  ): Promise<RoleEntity | null> {
    try {
      return await this.database.transaction(async (tx) => {
        const [role] = await tx
          .select()
          .from(businessRoles)
          .where(and(eq(businessRoles.id, roleId), eq(businessRoles.businessId, businessId)))
          .for('update')
          .limit(1);

        if (!role) return null;

        let updatedName = role.name;
        let updatedDescription = role.description;

        if (data.name !== undefined && data.name !== role.name) {
          if (role.isSystem) {
            throw new ForbiddenError('System role names cannot be renamed.');
          }
          updatedName = data.name;
        }

        if (data.description !== undefined) {
          updatedDescription = data.description;
        }

        if (updatedName !== role.name || updatedDescription !== role.description) {
          await tx
            .update(businessRoles)
            .set({
              name: updatedName,
              description: updatedDescription,
              updatedAt: new Date(),
            })
            .where(eq(businessRoles.id, roleId));
        }

        await tx.delete(businessRolePermissions).where(eq(businessRolePermissions.roleId, roleId));

        const assignedPerms: string[] = [];
        const permissionCodes = data.permissionCodes;

        if (permissionCodes.length > 0) {
          const uniqueCodes = [...new Set(permissionCodes)];

          const matchingPerms = await tx
            .select({ id: permissions.id, code: permissions.code })
            .from(permissions)
            .where(inArray(permissions.code, uniqueCodes));

          if (matchingPerms.length !== uniqueCodes.length) {
            throw new ValidationError('Unknown permission codes provided.', {
              permissions: 'One or more provided permission codes are invalid.',
            });
          }

          if (matchingPerms.length > 0) {
            await tx.insert(businessRolePermissions).values(
              matchingPerms.map((p) => ({
                roleId: role.id,
                permissionId: p.id,
              })),
            );
            assignedPerms.push(...matchingPerms.map((p) => p.code));
          }
        }

        return {
          id: role.id,
          businessId: role.businessId,
          name: updatedName,
          description: updatedDescription,
          isSystem: role.isSystem,
          displayOrder: role.displayOrder,
          permissions: assignedPerms,
          createdAt: role.createdAt,
          updatedAt: new Date(),
        };
      });
    } catch (error) {
      handleUniqueConstraint(error, {
        uq_business_roles_name: 'Role name already exists for this business.',
        business_roles: 'Role name already exists for this business.',
      });
      throw error;
    }
  }

  async deleteCustomRole(roleId: string, businessId: string): Promise<void> {
    const [role] = await this.database
      .select()
      .from(businessRoles)
      .where(and(eq(businessRoles.id, roleId), eq(businessRoles.businessId, businessId)))
      .limit(1);

    if (!role) {
      throw new ResourceNotFoundError('Role not found or does not belong to this business.');
    }

    if (role.isSystem) {
      throw new ForbiddenError('System roles cannot be deleted.');
    }

    // Check if any team members are currently assigned to this role
    const [assignedMember] = await this.database
      .select({ id: businessMembers.id })
      .from(businessMembers)
      .where(and(eq(businessMembers.roleId, roleId), eq(businessMembers.businessId, businessId)))
      .limit(1);

    if (assignedMember) {
      throw new ConflictError(
        'Cannot delete role because team members are currently assigned to it. Please reassign them first.',
      );
    }

    await this.database.transaction(async (tx) => {
      await tx.delete(businessRolePermissions).where(eq(businessRolePermissions.roleId, roleId));
      await tx.delete(businessRoles).where(eq(businessRoles.id, roleId));
    });
  }

  async hasPermission(
    roleId: string,
    businessId: string,
    permissionCode: string,
  ): Promise<boolean> {
    const [role] = await this.database
      .select({
        isSystem: businessRoles.isSystem,
        name: businessRoles.name,
      })
      .from(businessRoles)
      .where(and(eq(businessRoles.id, roleId), eq(businessRoles.businessId, businessId)))
      .limit(1);

    if (!role) return false;

    if (role.isSystem && role.name === OWNER_ROLE_NAME) {
      return true;
    }

    const [match] = await this.database
      .select({ roleId: businessRolePermissions.roleId })
      .from(businessRolePermissions)
      .innerJoin(permissions, eq(businessRolePermissions.permissionId, permissions.id))
      .where(and(eq(businessRolePermissions.roleId, roleId), eq(permissions.code, permissionCode)))
      .limit(1);

    return Boolean(match);
  }

  /**
   * Checks whether the given role is the system 'Owner' role for this business.
   * System owners bypass branch assignment checks (they have implicit access to all salon branches).
   */
  async isOwner(roleId: string, businessId: string): Promise<boolean> {
    const [role] = await this.database
      .select({
        isSystem: businessRoles.isSystem,
        name: businessRoles.name,
      })
      .from(businessRoles)
      .where(and(eq(businessRoles.id, roleId), eq(businessRoles.businessId, businessId)))
      .limit(1);

    return Boolean(role?.isSystem && role.name === OWNER_ROLE_NAME);
  }

  async getUserPermissions(roleId: string, businessId: string): Promise<UserPermissionsResult> {
    const [role] = await this.database
      .select({
        id: businessRoles.id,
        name: businessRoles.name,
        isSystem: businessRoles.isSystem,
      })
      .from(businessRoles)
      .where(and(eq(businessRoles.id, roleId), eq(businessRoles.businessId, businessId)))
      .limit(1);

    if (!role) {
      throw new ResourceNotFoundError('Assigned role not found for this business.');
    }

    const isOwner = Boolean(
      role.isSystem && role.name.toLowerCase() === OWNER_ROLE_NAME.toLowerCase(),
    );

    if (isOwner) {
      const allPermRows = await this.database.select({ code: permissions.code }).from(permissions);
      return {
        roleId: role.id,
        roleName: role.name,
        isOwner: true,
        permissions: allPermRows.map((p) => p.code),
      };
    }

    const rolePermRows = await this.database
      .select({ code: permissions.code })
      .from(businessRolePermissions)
      .innerJoin(permissions, eq(businessRolePermissions.permissionId, permissions.id))
      .where(eq(businessRolePermissions.roleId, role.id));

    return {
      roleId: role.id,
      roleName: role.name,
      isOwner: false,
      permissions: rolePermRows.map((p) => p.code),
    };
  }

  async getBusinessMembers(businessId: string): Promise<BusinessMemberItem[]> {
    const rows = await this.database
      .select({
        id: businessMembers.id,
        businessId: businessMembers.businessId,
        userId: businessMembers.userId,
        roleId: businessMembers.roleId,
        roleName: businessRoles.name,
        isSystemRole: businessRoles.isSystem,
        status: businessMembers.status,
        joinedAt: businessMembers.joinedAt,
      })
      .from(businessMembers)
      .innerJoin(businessRoles, eq(businessMembers.roleId, businessRoles.id))
      .where(eq(businessMembers.businessId, businessId));

    return rows;
  }

  async assignMemberRole(
    businessId: string,
    memberId: string,
    roleId: string,
  ): Promise<BusinessMemberItem> {
    const [member] = await this.database
      .select({
        id: businessMembers.id,
        businessId: businessMembers.businessId,
        userId: businessMembers.userId,
        roleId: businessMembers.roleId,
        status: businessMembers.status,
        joinedAt: businessMembers.joinedAt,
        currentRoleName: businessRoles.name,
        currentRoleIsSystem: businessRoles.isSystem,
      })
      .from(businessMembers)
      .innerJoin(businessRoles, eq(businessMembers.roleId, businessRoles.id))
      .where(and(eq(businessMembers.id, memberId), eq(businessMembers.businessId, businessId)))
      .limit(1);

    if (!member) {
      throw new ResourceNotFoundError('Business member not found.');
    }

    const [targetRole] = await this.database
      .select()
      .from(businessRoles)
      .where(and(eq(businessRoles.id, roleId), eq(businessRoles.businessId, businessId)))
      .limit(1);

    if (!targetRole) {
      throw new ResourceNotFoundError('Target role not found in this business.');
    }

    // Owner role cannot be directly assigned via standard role assignment
    if (targetRole.isSystem && targetRole.name.toLowerCase() === OWNER_ROLE_NAME.toLowerCase()) {
      throw new ForbiddenError(
        'The Owner role cannot be directly assigned. Use the Transfer Ownership process to transfer salon ownership.',
      );
    }

    // Business Owner cannot be demoted via standard role assignment
    if (
      member.currentRoleIsSystem &&
      member.currentRoleName.toLowerCase() === OWNER_ROLE_NAME.toLowerCase()
    ) {
      throw new ForbiddenError(
        'Cannot reassign the role of the business Owner. Use the Transfer Ownership process instead.',
      );
    }

    await this.database
      .update(businessMembers)
      .set({
        roleId: targetRole.id,
        updatedAt: new Date(),
      })
      .where(eq(businessMembers.id, memberId));

    return {
      id: member.id,
      businessId: member.businessId,
      userId: member.userId,
      roleId: targetRole.id,
      roleName: targetRole.name,
      isSystemRole: targetRole.isSystem,
      status: member.status,
      joinedAt: member.joinedAt,
    };
  }

  async transferOwnership(
    businessId: string,
    currentOwnerUserId: string,
    newOwnerMemberId: string,
  ): Promise<TransferOwnershipResult> {
    // 1. Fetch current owner member
    const [currentOwnerMember] = await this.database
      .select({
        id: businessMembers.id,
        businessId: businessMembers.businessId,
        userId: businessMembers.userId,
        roleId: businessMembers.roleId,
        status: businessMembers.status,
        joinedAt: businessMembers.joinedAt,
        roleName: businessRoles.name,
        isSystemRole: businessRoles.isSystem,
      })
      .from(businessMembers)
      .innerJoin(businessRoles, eq(businessMembers.roleId, businessRoles.id))
      .where(
        and(
          eq(businessMembers.businessId, businessId),
          eq(businessMembers.userId, currentOwnerUserId),
          eq(businessMembers.status, 'active'),
        ),
      )
      .limit(1);

    if (
      !currentOwnerMember?.isSystemRole ||
      currentOwnerMember.roleName.toLowerCase() !== OWNER_ROLE_NAME.toLowerCase()
    ) {
      throw new ForbiddenError(
        'Only the verified business Owner can transfer workspace ownership.',
      );
    }

    // 2. Fetch new owner member
    const [newOwnerMember] = await this.database
      .select({
        id: businessMembers.id,
        businessId: businessMembers.businessId,
        userId: businessMembers.userId,
        roleId: businessMembers.roleId,
        status: businessMembers.status,
        joinedAt: businessMembers.joinedAt,
        roleName: businessRoles.name,
        isSystemRole: businessRoles.isSystem,
      })
      .from(businessMembers)
      .innerJoin(businessRoles, eq(businessMembers.roleId, businessRoles.id))
      .where(
        and(eq(businessMembers.businessId, businessId), eq(businessMembers.id, newOwnerMemberId)),
      )
      .limit(1);

    if (!newOwnerMember) {
      throw new ResourceNotFoundError('Target team member not found in this business.');
    }

    if (newOwnerMember.status !== 'active' || !newOwnerMember.userId) {
      throw new ValidationError('Ownership can only be transferred to an active team member.');
    }

    if (newOwnerMember.id === currentOwnerMember.id) {
      throw new ValidationError('You are already the owner of this business.');
    }

    // 3. Find the Owner role
    const [ownerRole] = await this.database
      .select()
      .from(businessRoles)
      .where(
        and(
          eq(businessRoles.businessId, businessId),
          eq(businessRoles.isSystem, true),
          eq(businessRoles.name, OWNER_ROLE_NAME),
        ),
      )
      .limit(1);

    if (!ownerRole) {
      throw new ResourceNotFoundError('System Owner role not found.');
    }

    // 4. Ensure default system roles exist and resolve high administrative role for former owner
    await this.ensureDefaultRoles(businessId);

    const roles = await this.database
      .select()
      .from(businessRoles)
      .where(eq(businessRoles.businessId, businessId));

    const highRole =
      roles.find((r) => r.isSystem && r.name.toLowerCase() === 'high') ||
      roles.find((r) => r.name.toLowerCase() === 'manager') ||
      roles.find((r) => r.id !== ownerRole.id);

    if (!highRole) {
      throw new ResourceNotFoundError(
        'No suitable administrative role found for former owner transition.',
      );
    }

    // 5. Execute atomic transaction (preserving exactly 1 owner before and after)
    return await this.database.transaction(async (tx) => {
      const now = new Date();

      // CAS: Transition former owner to High/Administrator role ONLY IF they still hold the Owner role
      const [demoted] = await tx
        .update(businessMembers)
        .set({
          roleId: highRole.id,
          updatedAt: now,
        })
        .where(
          and(
            eq(businessMembers.id, currentOwnerMember.id),
            eq(businessMembers.roleId, ownerRole.id),
          ),
        )
        .returning({ id: businessMembers.id });

      if (!demoted) {
        throw new ConflictError(
          'Ownership transfer conflict: caller is no longer the active owner of this workspace.',
        );
      }

      // Promote target member to Owner
      const [promoted] = await tx
        .update(businessMembers)
        .set({
          roleId: ownerRole.id,
          updatedAt: now,
        })
        .where(and(eq(businessMembers.id, newOwnerMember.id), eq(businessMembers.status, 'active')))
        .returning({ id: businessMembers.id });

      if (!promoted) {
        throw new ConflictError(
          'Ownership transfer failed: target team member is no longer active in this workspace.',
        );
      }

      return {
        newOwner: {
          id: newOwnerMember.id,
          businessId: newOwnerMember.businessId,
          userId: newOwnerMember.userId,
          roleId: ownerRole.id,
          roleName: ownerRole.name,
          isSystemRole: ownerRole.isSystem,
          status: newOwnerMember.status,
          joinedAt: newOwnerMember.joinedAt,
        },
        formerOwner: {
          id: currentOwnerMember.id,
          businessId: currentOwnerMember.businessId,
          userId: currentOwnerMember.userId,
          roleId: highRole.id,
          roleName: highRole.name,
          isSystemRole: highRole.isSystem,
          status: currentOwnerMember.status,
          joinedAt: currentOwnerMember.joinedAt,
        },
      };
    });
  }
}
