import { businessMembers, db } from '@salon/database';
import { ForbiddenError, OWNER_ROLE_NAME, ValidationError } from '@salon/shared';
import {
  createTestBusiness,
  createTestRole,
  createTestUser,
  truncateAllTables,
} from '@salon/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { RbacRepository } from '../src/infrastructure/repositories/rbac.repository.js';

describe('RbacRepository Integration Tests', () => {
  let repository: RbacRepository;

  beforeEach(async () => {
    await truncateAllTables(db);
    repository = new RbacRepository(db);
  });

  it('should create a custom business role', async () => {
    const business = await createTestBusiness(db);

    const role = await repository.createCustomRole({
      businessId: business.id,
      name: 'Receptionist',
      description: 'Front desk management role',
      permissionCodes: [],
    });

    expect(role).toBeDefined();
    expect(role.id).toBeDefined();
    expect(role.name).toBe('Receptionist');
    expect(role.businessId).toBe(business.id);
    expect(role.isSystem).toBe(false);
  });

  it('should return true for hasPermission when role is System Owner', async () => {
    const business = await createTestBusiness(db);

    // Create system owner role using factory with isSystem: true
    const ownerRole = await createTestRole(db, {
      businessId: business.id,
      name: OWNER_ROLE_NAME,
      isSystem: true,
    });

    const hasPerm = await repository.hasPermission(ownerRole.id, business.id, 'appointments:write');
    expect(hasPerm).toBe(true);
  });

  it('should retrieve business roles list', async () => {
    const business = await createTestBusiness(db);

    await repository.createCustomRole({
      businessId: business.id,
      name: 'Manager',
      description: 'Manager role',
      permissionCodes: [],
    });

    const roles = await repository.getBusinessRoles(business.id);
    expect(roles.length).toBe(7);
    expect(roles.some((r) => r.name === 'Manager')).toBe(true);
    expect(roles.some((r) => r.name === 'Owner')).toBe(true);
    expect(roles.some((r) => r.name === 'Medium')).toBe(true);
  });

  it('should return true for isOwner when role is System Owner and false otherwise', async () => {
    const business = await createTestBusiness(db);
    const otherBusiness = await createTestBusiness(db);

    const ownerRole = await createTestRole(db, {
      businessId: business.id,
      name: OWNER_ROLE_NAME,
      isSystem: true,
    });

    const customRole = await repository.createCustomRole({
      businessId: business.id,
      name: 'Manager',
      permissionCodes: [],
    });

    expect(await repository.isOwner(ownerRole.id, business.id)).toBe(true);
    expect(await repository.isOwner(customRole.id, business.id)).toBe(false);
    // Tenant isolation: Owner role from business 1 must return false for business 2
    expect(await repository.isOwner(ownerRole.id, otherBusiness.id)).toBe(false);
  });

  it('should reject directly assigning the Owner role via assignMemberRole', async () => {
    const business = await createTestBusiness(db);
    const user = await createTestUser(db);

    const ownerRole = await createTestRole(db, {
      businessId: business.id,
      name: OWNER_ROLE_NAME,
      isSystem: true,
    });

    const staffRole = await createTestRole(db, {
      businessId: business.id,
      name: 'Staff',
      isSystem: true,
    });

    const [member] = await db
      .insert(businessMembers)
      .values({
        businessId: business.id,
        userId: user.id,
        roleId: staffRole.id,
        status: 'active',
      })
      .returning();

    await expect(repository.assignMemberRole(business.id, member.id, ownerRole.id)).rejects.toThrow(
      ForbiddenError,
    );
  });

  it('should reject directly demoting the Owner role via assignMemberRole', async () => {
    const business = await createTestBusiness(db);
    const user = await createTestUser(db);

    const ownerRole = await createTestRole(db, {
      businessId: business.id,
      name: OWNER_ROLE_NAME,
      isSystem: true,
    });

    const staffRole = await createTestRole(db, {
      businessId: business.id,
      name: 'Staff',
      isSystem: true,
    });

    const [member] = await db
      .insert(businessMembers)
      .values({
        businessId: business.id,
        userId: user.id,
        roleId: ownerRole.id,
        status: 'active',
      })
      .returning();

    await expect(repository.assignMemberRole(business.id, member.id, staffRole.id)).rejects.toThrow(
      ForbiddenError,
    );
  });

  it('should successfully transfer workspace ownership to another active team member', async () => {
    const business = await createTestBusiness(db);
    const ownerUser = await createTestUser(db);
    const targetUser = await createTestUser(db);

    const ownerRole = await createTestRole(db, {
      businessId: business.id,
      name: OWNER_ROLE_NAME,
      isSystem: true,
    });

    const staffRole = await createTestRole(db, {
      businessId: business.id,
      name: 'Staff',
      isSystem: true,
    });

    const [ownerMember] = await db
      .insert(businessMembers)
      .values({
        businessId: business.id,
        userId: ownerUser.id,
        roleId: ownerRole.id,
        status: 'active',
      })
      .returning();

    const [targetMember] = await db
      .insert(businessMembers)
      .values({
        businessId: business.id,
        userId: targetUser.id,
        roleId: staffRole.id,
        status: 'active',
      })
      .returning();

    const result = await repository.transferOwnership(business.id, ownerUser.id, targetMember.id);

    expect(result.newOwner.roleId).toBe(ownerRole.id);
    expect(result.newOwner.roleName).toBe(OWNER_ROLE_NAME);
    expect(result.formerOwner.roleName).toBe('High');

    // Verify in database: targetMember is now Owner
    const members = await repository.getBusinessMembers(business.id);
    const updatedTarget = members.find((m) => m.id === targetMember.id);
    const updatedFormer = members.find((m) => m.id === ownerMember.id);

    expect(updatedTarget?.roleName).toBe(OWNER_ROLE_NAME);
    expect(updatedFormer?.roleName).toBe('High');

    // Exactly one owner invariant
    const owners = members.filter((m) => m.roleName === OWNER_ROLE_NAME && m.status === 'active');
    expect(owners.length).toBe(1);
    expect(owners[0]?.id).toBe(targetMember.id);
  });

  it('should reject transfer ownership if caller is not the owner or if target member is not active', async () => {
    const business = await createTestBusiness(db);
    const notOwnerUser = await createTestUser(db);
    const invitedUser = await createTestUser(db);

    const staffRole = await createTestRole(db, {
      businessId: business.id,
      name: 'Staff',
      isSystem: true,
    });

    const [_nonOwnerMember] = await db
      .insert(businessMembers)
      .values({
        businessId: business.id,
        userId: notOwnerUser.id,
        roleId: staffRole.id,
        status: 'active',
      })
      .returning();

    const [invitedMember] = await db
      .insert(businessMembers)
      .values({
        businessId: business.id,
        userId: invitedUser.id,
        roleId: staffRole.id,
        status: 'invited',
      })
      .returning();

    // 1. Non-owner caller must fail
    await expect(
      repository.transferOwnership(business.id, notOwnerUser.id, invitedMember.id),
    ).rejects.toThrow(ForbiddenError);

    // 2. Setting up real owner, but transferring to 'invited' member must fail
    const ownerUser = await createTestUser(db);
    const ownerRole = await createTestRole(db, {
      businessId: business.id,
      name: OWNER_ROLE_NAME,
      isSystem: true,
    });

    await db
      .insert(businessMembers)
      .values({
        businessId: business.id,
        userId: ownerUser.id,
        roleId: ownerRole.id,
        status: 'active',
      })
      .returning();

    await expect(
      repository.transferOwnership(business.id, ownerUser.id, invitedMember.id),
    ).rejects.toThrow(ValidationError);
  });
});
