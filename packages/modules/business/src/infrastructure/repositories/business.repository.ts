import {
  businesses,
  businessMedia,
  businessMembers,
  businessRolePermissions,
  businessRoles,
  type db,
  permissions,
} from '@salon/database';
import { DEFAULT_SYSTEM_ROLES, ForbiddenError, OWNER_ROLE_NAME } from '@salon/shared';
import { and, eq, getTableColumns, inArray, sql } from 'drizzle-orm';
import type {
  BusinessMemberAccessRecord,
  BusinessMemberStatus,
  CreateBusinessWithOwnerData,
  IBusinessRepository,
  UpdateBusinessData,
} from '../../application/ports/business-repository.port.js';
import type { BusinessEntity } from '../../domain/entities/business.entity.js';
import type { BusinessMediaEntity } from '../../domain/entities/business-media.entity.js';

/** A full `businesses` row as Drizzle returns it — the ONLY shape the entity accepts. */
type BusinessRow = typeof businesses.$inferSelect;
type BusinessMediaRow = typeof businessMedia.$inferSelect;

function toBusinessMediaEntity(row: BusinessMediaRow): BusinessMediaEntity {
  return {
    businessId: row.businessId,
    mediaFileId: row.mediaFileId,
    purpose: row.purpose,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Normalises the `social_links` jsonb column into the `Record<string, string>` the API declares.
 *
 * `jsonb` surfaces as `unknown`, so this is the single deliberate narrowing point for that column.
 * Non-string values are dropped rather than asserted: a cast (`as Record<string, string>`) would
 * publish whatever a bad write put in the column, and this mapper is the boundary that stops it.
 */
function toSocialLinks(value: unknown): Record<string, string> | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'object' || Array.isArray(value)) return null;

  const links: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === 'string') links[key] = entry;
  }

  return links;
}

/**
 * Maps a database row into a BusinessEntity.
 * Explicitly copies columns and narrows `social_links` jsonb without unsafe type casting.
 */
function toBusinessEntity(row: BusinessRow): BusinessEntity {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    email: row.email,
    phoneNumber: row.phoneNumber,
    status: row.status,
    isPublished: row.isPublished,
    socialLinks: toSocialLinks(row.socialLinks),
    verifiedAt: row.verifiedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class BusinessRepository implements IBusinessRepository {
  constructor(private readonly database: typeof db) {}

  /**
   * Resolves the user id holding the system `Owner` role for a business.
   *
   * Deliberately a NAMED METHOD rather than a field on the entity: ownership is derived from
   * `business_members` + `business_roles`, so it costs an extra join. As a prop it forced that join
   * onto every read (including the tenant middleware's `findById`); as a method, callers pay only
   * when they genuinely need the owner.
   */
  async getOwnerUserId(businessId: string): Promise<string | null> {
    const [owner] = await this.database
      .select({ userId: businessMembers.userId })
      .from(businessMembers)
      .innerJoin(businessRoles, eq(businessMembers.roleId, businessRoles.id))
      .where(
        and(
          eq(businessMembers.businessId, businessId),
          eq(businessMembers.status, 'active'),
          eq(businessRoles.isSystem, true),
          eq(businessRoles.name, OWNER_ROLE_NAME),
        ),
      )
      .limit(1);

    return owner?.userId ?? null;
  }

  async findOwnerBusinessMember(
    businessId: string,
  ): Promise<{ memberId: string; userId: string } | null> {
    const [owner] = await this.database
      .select({
        memberId: businessMembers.id,
        userId: businessMembers.userId,
      })
      .from(businessMembers)
      .innerJoin(businessRoles, eq(businessMembers.roleId, businessRoles.id))
      .where(
        and(
          eq(businessMembers.businessId, businessId),
          eq(businessMembers.status, 'active'),
          eq(businessRoles.isSystem, true),
          eq(businessRoles.name, OWNER_ROLE_NAME),
        ),
      )
      .limit(1);

    if (!owner?.userId) return null;
    return { memberId: owner.memberId, userId: owner.userId };
  }

  async findById(id: string): Promise<BusinessEntity | null> {
    const [row] = await this.database
      .select()
      .from(businesses)
      .where(eq(businesses.id, id))
      .limit(1);

    return row ? toBusinessEntity(row) : null;
  }

  async findBySlug(slug: string): Promise<BusinessEntity | null> {
    const [row] = await this.database
      .select()
      .from(businesses)
      .where(eq(businesses.slug, slug))
      .limit(1);

    return row ? toBusinessEntity(row) : null;
  }

  /**
   * Fast existence check for cross-module validators.
   * Runs a lightweight `SELECT id LIMIT 1` instead of loading the full business
   * record to keep tenant validation fast.
   */
  async exists(id: string): Promise<boolean> {
    const [row] = await this.database
      .select({ id: businesses.id })
      .from(businesses)
      .where(eq(businesses.id, id))
      .limit(1);

    return row !== undefined;
  }

  async getMembership(
    userId: string,
    businessId: string,
  ): Promise<{ memberId: string; roleId: string } | null> {
    const [member] = await this.database
      .select({
        memberId: businessMembers.id,
        roleId: businessMembers.roleId,
      })
      .from(businessMembers)
      .where(
        and(
          eq(businessMembers.userId, userId),
          eq(businessMembers.businessId, businessId),
          // SECURITY: Only active members may pass tenantMiddleware. Pending ('invited') and
          // calendar-only ('schedule_only') memberships have zero workspace API access.
          eq(businessMembers.status, 'active'),
        ),
      )
      .limit(1);

    if (!member) return null;

    return {
      memberId: member.memberId,
      roleId: member.roleId,
    };
  }

  /**
   * Every business the given user is an ACTIVE member of.
   */
  async getUserBusinesses(userId: string): Promise<BusinessEntity[]> {
    const rows = await this.database
      .select(getTableColumns(businesses))
      .from(businessMembers)
      .innerJoin(businesses, eq(businessMembers.businessId, businesses.id))
      .where(and(eq(businessMembers.userId, userId), eq(businessMembers.status, 'active')));

    return rows.map((row) => toBusinessEntity(row));
  }

  async update(id: string, data: UpdateBusinessData): Promise<BusinessEntity | null> {
    const updatePayload: Record<string, unknown> = {};

    if (data.name !== undefined) updatePayload.name = data.name;
    if (data.description !== undefined) updatePayload.description = data.description;
    if (data.email !== undefined) updatePayload.email = data.email;
    if (data.phoneNumber !== undefined) updatePayload.phoneNumber = data.phoneNumber;
    if (data.socialLinks !== undefined) updatePayload.socialLinks = data.socialLinks;

    if (Object.keys(updatePayload).length === 0) {
      return this.findById(id);
    }

    const [updatedRow] = await this.database
      .update(businesses)
      .set(updatePayload)
      .where(eq(businesses.id, id))
      .returning();

    if (!updatedRow) return null;

    return toBusinessEntity(updatedRow);
  }

  /**
   * Bootstraps a new business tenant atomically inside a database transaction.
   *
   * Transaction Invariants:
   * 1. Inserts the `businesses` row.
   * 2. Inserts the system `Owner` role in `business_roles` (`isSystem: true`).
   * 3. Inserts the creator's record in `business_members` linked to the owner role.
   *
   * If any step fails (e.g. unique slug collision), the entire transaction rolls back,
   * guaranteeing no orphaned businesses or memberless tenants exist.
   */
  async createWithOwner(data: CreateBusinessWithOwnerData): Promise<BusinessEntity> {
    const createdBusiness = await this.database.transaction(async (tx) => {
      // 1. Create the Business record
      const [newBusiness] = await tx
        .insert(businesses)
        .values({
          name: data.business.name,
          slug: data.business.slug,
          email: data.business.email,
          phoneNumber: data.business.phoneNumber,
          description: data.business.description,
          socialLinks: data.business.socialLinks,
        })
        .returning();

      if (!newBusiness) {
        throw new Error('Failed to insert business entity into database.');
      }

      // 2. Create default 'Owner' role for this business
      const [newBusinessRole] = await tx
        .insert(businessRoles)
        .values({
          businessId: newBusiness.id,
          name: OWNER_ROLE_NAME,
          isSystem: true,
        })
        .returning();

      if (!newBusinessRole) {
        throw new Error('Failed to create Owner role.');
      }

      // 3. Link the user as a member of the business with the Owner role
      const [businessMember] = await tx
        .insert(businessMembers)
        .values({
          businessId: newBusiness.id,
          userId: data.ownerUserId,
          roleId: newBusinessRole.id,
        })
        .returning();

      if (!businessMember) {
        throw new Error('Failed to link business owner.');
      }

      return newBusiness;
    });

    return toBusinessEntity(createdBusiness);
  }

  /**
   * Verifies that a business member ID exists and belongs to the given business workspace (tenant).
   * Used for cross-module validation (e.g. Staff onboarding) to protect against IDOR.
   */
  async isBusinessMemberInBusiness(businessId: string, businessMemberId: string): Promise<boolean> {
    const member = await this.database.query.businessMembers.findFirst({
      where: and(
        eq(businessMembers.id, businessMemberId),
        eq(businessMembers.businessId, businessId),
      ),
      columns: { id: true },
    });

    return Boolean(member);
  }

  async createBusinessMember(businessId: string, userId: string, roleId: string): Promise<void> {
    await this.database.insert(businessMembers).values({
      businessId,
      userId,
      roleId,
    });
  }

  async isSoleOwner(businessId: string, businessMemberId: string): Promise<boolean> {
    const [member] = await this.database
      .select({ roleName: businessRoles.name, isSystem: businessRoles.isSystem })
      .from(businessMembers)
      .innerJoin(businessRoles, eq(businessMembers.roleId, businessRoles.id))
      .where(
        and(eq(businessMembers.businessId, businessId), eq(businessMembers.id, businessMemberId)),
      )
      .limit(1);

    if (!member?.isSystem || member.roleName !== OWNER_ROLE_NAME) return false;

    const owners = await this.database
      .select({ id: businessMembers.id })
      .from(businessMembers)
      .innerJoin(businessRoles, eq(businessMembers.roleId, businessRoles.id))
      .where(
        and(
          eq(businessMembers.businessId, businessId),
          eq(businessMembers.status, 'active'),
          eq(businessRoles.name, OWNER_ROLE_NAME),
        ),
      );

    return owners.length <= 1;
  }

  async resolveOrCreateStaffRole(
    businessId: string,
    requestedRoleId?: string | null,
  ): Promise<{ roleId: string; roleName: string }> {
    if (requestedRoleId) {
      const [roleRow] = await this.database
        .select({ id: businessRoles.id, name: businessRoles.name })
        .from(businessRoles)
        .where(and(eq(businessRoles.id, requestedRoleId), eq(businessRoles.businessId, businessId)))
        .limit(1);

      if (!roleRow) {
        throw new ForbiddenError('Invalid role ID or role does not belong to this business.');
      }

      if (roleRow.name.toLowerCase() === OWNER_ROLE_NAME.toLowerCase()) {
        throw new ForbiddenError(
          'The Owner role cannot be directly assigned. Use the Transfer Ownership process to transfer salon ownership.',
        );
      }

      return { roleId: roleRow.id, roleName: roleRow.name };
    }

    const existingRoles = await this.database
      .select({
        id: businessRoles.id,
        name: businessRoles.name,
        isSystem: businessRoles.isSystem,
      })
      .from(businessRoles)
      .where(eq(businessRoles.businessId, businessId));

    const preferredRole =
      existingRoles.find((r) => r.name.toLowerCase() === 'basic') ??
      existingRoles.find((r) => r.name.toLowerCase() === 'staff') ??
      existingRoles.find(
        (r) =>
          r.name.toLowerCase() !== OWNER_ROLE_NAME.toLowerCase() &&
          r.name.toLowerCase() !== 'no access',
      );

    if (preferredRole) {
      await this.seedSystemRolePermissionsIfEmpty(preferredRole.id, preferredRole.name);
      return { roleId: preferredRole.id, roleName: preferredRole.name };
    }

    const [createdRole] = await this.database
      .insert(businessRoles)
      .values({
        businessId,
        name: 'Basic',
        description: 'Access to view own calendar, book appointments, and view client directory.',
        isSystem: true,
        displayOrder: 5,
      })
      .onConflictDoNothing({ target: [businessRoles.businessId, businessRoles.name] })
      .returning({ id: businessRoles.id, name: businessRoles.name });

    if (createdRole) {
      await this.seedSystemRolePermissionsIfEmpty(createdRole.id, createdRole.name);
      return { roleId: createdRole.id, roleName: createdRole.name };
    }

    const [fallbackRole] = await this.database
      .select({ id: businessRoles.id, name: businessRoles.name })
      .from(businessRoles)
      .where(and(eq(businessRoles.businessId, businessId), eq(businessRoles.name, 'Basic')))
      .limit(1);

    if (!fallbackRole) {
      throw new Error('Failed to resolve or provision default staff role.');
    }

    await this.seedSystemRolePermissionsIfEmpty(fallbackRole.id, fallbackRole.name);
    return { roleId: fallbackRole.id, roleName: fallbackRole.name };
  }

  private async seedSystemRolePermissionsIfEmpty(roleId: string, roleName: string): Promise<void> {
    const preset = DEFAULT_SYSTEM_ROLES.find(
      (r) => r.name.toLowerCase() === roleName.toLowerCase(),
    );
    if (!preset || preset.permissions.length === 0) return;

    const [existingPerm] = await this.database
      .select({ roleId: businessRolePermissions.roleId })
      .from(businessRolePermissions)
      .where(eq(businessRolePermissions.roleId, roleId))
      .limit(1);

    if (existingPerm) return;

    const matchingPerms = await this.database
      .select({ id: permissions.id })
      .from(permissions)
      .where(inArray(permissions.code, [...preset.permissions]));

    if (matchingPerms.length === 0) return;

    await this.database
      .insert(businessRolePermissions)
      .values(matchingPerms.map((p) => ({ roleId, permissionId: p.id })))
      .onConflictDoNothing();
  }

  async findBusinessMemberByUserId(
    businessId: string,
    userId: string,
  ): Promise<BusinessMemberAccessRecord | null> {
    const [row] = await this.database
      .select({
        id: businessMembers.id,
        userId: businessMembers.userId,
        invitedEmail: businessMembers.invitedEmail,
        roleId: businessMembers.roleId,
        roleName: businessRoles.name,
        status: businessMembers.status,
      })
      .from(businessMembers)
      .innerJoin(businessRoles, eq(businessMembers.roleId, businessRoles.id))
      .where(and(eq(businessMembers.businessId, businessId), eq(businessMembers.userId, userId)))
      .limit(1);

    return row ?? null;
  }

  async findBusinessMemberByInvitedEmail(
    businessId: string,
    email: string,
  ): Promise<BusinessMemberAccessRecord | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const [row] = await this.database
      .select({
        id: businessMembers.id,
        userId: businessMembers.userId,
        invitedEmail: businessMembers.invitedEmail,
        roleId: businessMembers.roleId,
        roleName: businessRoles.name,
        status: businessMembers.status,
      })
      .from(businessMembers)
      .innerJoin(businessRoles, eq(businessMembers.roleId, businessRoles.id))
      .where(
        and(
          eq(businessMembers.businessId, businessId),
          sql`lower(${businessMembers.invitedEmail}) = ${normalizedEmail}`,
        ),
      )
      .limit(1);

    return row ?? null;
  }

  async findBusinessMemberById(
    businessId: string,
    memberId: string,
  ): Promise<BusinessMemberAccessRecord | null> {
    const [row] = await this.database
      .select({
        id: businessMembers.id,
        userId: businessMembers.userId,
        invitedEmail: businessMembers.invitedEmail,
        roleId: businessMembers.roleId,
        roleName: businessRoles.name,
        status: businessMembers.status,
      })
      .from(businessMembers)
      .innerJoin(businessRoles, eq(businessMembers.roleId, businessRoles.id))
      .where(and(eq(businessMembers.businessId, businessId), eq(businessMembers.id, memberId)))
      .limit(1);

    return row ?? null;
  }

  async findBusinessMembersByIds(
    businessId: string,
    memberIds: string[],
  ): Promise<BusinessMemberAccessRecord[]> {
    if (memberIds.length === 0) return [];
    const uniqueIds = Array.from(new Set(memberIds));

    return await this.database
      .select({
        id: businessMembers.id,
        userId: businessMembers.userId,
        invitedEmail: businessMembers.invitedEmail,
        roleId: businessMembers.roleId,
        roleName: businessRoles.name,
        status: businessMembers.status,
      })
      .from(businessMembers)
      .innerJoin(businessRoles, eq(businessMembers.roleId, businessRoles.id))
      .where(
        and(eq(businessMembers.businessId, businessId), inArray(businessMembers.id, uniqueIds)),
      );
  }

  async createBusinessMemberWithStatus(data: {
    businessId: string;
    userId: string | null;
    invitedEmail?: string | null | undefined;
    roleId: string;
    status: BusinessMemberStatus;
  }): Promise<{
    id: string;
    userId: string | null;
    invitedEmail: string | null;
    roleId: string;
    status: BusinessMemberStatus;
  }> {
    const [created] = await this.database
      .insert(businessMembers)
      .values({
        businessId: data.businessId,
        userId: data.userId,
        invitedEmail: data.invitedEmail ?? null,
        roleId: data.roleId,
        status: data.status,
      })
      .returning({
        id: businessMembers.id,
        userId: businessMembers.userId,
        invitedEmail: businessMembers.invitedEmail,
        roleId: businessMembers.roleId,
        status: businessMembers.status,
      });

    if (!created) {
      throw new Error('Failed to create business member.');
    }

    return created;
  }

  async updateBusinessMemberOnboarding(data: {
    businessId: string;
    memberId: string;
    userId?: string | null | undefined;
    invitedEmail?: string | null | undefined;
    roleId?: string | undefined;
    status?: BusinessMemberStatus | undefined;
    joinedAt?: Date | undefined;
  }): Promise<boolean> {
    const updateSet: {
      userId?: string | null;
      invitedEmail?: string | null;
      roleId?: string;
      status?: BusinessMemberStatus;
      joinedAt?: Date;
      updatedAt: Date;
    } = {
      updatedAt: new Date(),
    };

    if (data.userId !== undefined) updateSet.userId = data.userId;
    if (data.invitedEmail !== undefined) updateSet.invitedEmail = data.invitedEmail;
    if (data.roleId !== undefined) updateSet.roleId = data.roleId;
    if (data.status !== undefined) updateSet.status = data.status;
    if (data.joinedAt !== undefined) updateSet.joinedAt = data.joinedAt;

    const [updated] = await this.database
      .update(businessMembers)
      .set(updateSet)
      .where(
        and(eq(businessMembers.id, data.memberId), eq(businessMembers.businessId, data.businessId)),
      )
      .returning({ id: businessMembers.id });

    return Boolean(updated);
  }

  async deleteBusinessMemberById(businessId: string, memberId: string): Promise<void> {
    await this.database
      .delete(businessMembers)
      .where(and(eq(businessMembers.id, memberId), eq(businessMembers.businessId, businessId)));
  }

  async upsertBusinessLogo(businessId: string, mediaFileId: string): Promise<BusinessMediaEntity> {
    const now = new Date();
    const [row] = await this.database
      .insert(businessMedia)
      .values({
        businessId,
        mediaFileId,
        purpose: 'logo',
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [businessMedia.businessId, businessMedia.purpose],
        set: {
          mediaFileId,
          updatedAt: now,
        },
      })
      .returning();

    if (!row) {
      throw new Error('Failed to upsert business logo.');
    }

    return toBusinessMediaEntity(row);
  }

  async deleteBusinessLogo(businessId: string): Promise<boolean> {
    const [deleted] = await this.database
      .delete(businessMedia)
      .where(and(eq(businessMedia.businessId, businessId), eq(businessMedia.purpose, 'logo')))
      .returning({ businessId: businessMedia.businessId });

    return Boolean(deleted);
  }

  async findBusinessLogo(businessId: string): Promise<BusinessMediaEntity | null> {
    const [row] = await this.database
      .select()
      .from(businessMedia)
      .where(and(eq(businessMedia.businessId, businessId), eq(businessMedia.purpose, 'logo')))
      .limit(1);

    return row ? toBusinessMediaEntity(row) : null;
  }

  async findBusinessLogosByBusinessIds(
    businessIds: string[],
  ): Promise<Map<string, BusinessMediaEntity>> {
    const result = new Map<string, BusinessMediaEntity>();
    const uniqueIds = Array.from(new Set(businessIds));
    if (uniqueIds.length === 0) {
      return result;
    }

    const rows = await this.database
      .select()
      .from(businessMedia)
      .where(and(inArray(businessMedia.businessId, uniqueIds), eq(businessMedia.purpose, 'logo')));

    for (const row of rows) {
      result.set(row.businessId, toBusinessMediaEntity(row));
    }

    return result;
  }
}
