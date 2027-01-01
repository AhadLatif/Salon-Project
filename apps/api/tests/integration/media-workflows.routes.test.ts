import { randomUUID } from 'node:crypto';
import { config } from '@salon/config';
import {
  branches,
  businesses,
  businessRolePermissions,
  db,
  mediaFiles,
  permissions,
  staffBranchAssignments,
} from '@salon/database';
import { DEFAULT_SYSTEM_ROLES } from '@salon/shared';
import {
  createTestBranch,
  createTestBusiness,
  createTestBusinessMember,
  createTestRole,
  createTestService,
  createTestStaffMember,
  createTestUser,
  generateTestJwtToken,
  truncateAllTables,
} from '@salon/testing';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import {
  marketplaceBookingRateLimiter,
  marketplacePlaceIpRateLimiter,
  marketplaceRateLimiter,
} from '../../src/http/middlewares/marketplace-rate-limiter.js';

const app = createApp();

const VALID_JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
  0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

const VALID_WEBP = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);

let phoneSequence = 3000;
function nextPhone(): string {
  phoneSequence += 1;
  return `+1415555${String(phoneSequence).padStart(4, '0')}`;
}

type SystemRoleName = 'Owner' | 'High' | 'Medium' | 'Low' | 'Basic' | 'No access';

async function createMemberWithSystemRole(businessId: string, roleName: SystemRoleName) {
  const preset = DEFAULT_SYSTEM_ROLES.find((entry) => entry.name === roleName);
  if (!preset) {
    throw new Error(`Unknown system role preset: ${roleName}`);
  }

  const user = await createTestUser(db, { primaryPhone: nextPhone() });
  const role = await createTestRole(db, {
    businessId,
    name: preset.name,
    description: preset.description,
    isSystem: true,
  });

  if (preset.permissions.length > 0) {
    const permissionRows = await db
      .select()
      .from(permissions)
      .where(inArray(permissions.code, [...preset.permissions]));

    expect(permissionRows).toHaveLength(preset.permissions.length);

    await db.insert(businessRolePermissions).values(
      permissionRows.map((perm) => ({
        roleId: role.id,
        permissionId: perm.id,
      })),
    );
  }

  const member = await createTestBusinessMember(db, {
    businessId,
    userId: user.id,
    roleId: role.id,
  });

  const token = generateTestJwtToken(
    { userId: user.id, email: user.primaryEmail },
    config.secret.jwt,
  );

  return {
    user,
    role,
    member,
    token,
    headers: {
      Authorization: `Bearer ${token}`,
      'x-business-id': businessId,
    },
  };
}

async function createTenantFixture(overrides?: { name?: string; slug?: string }) {
  const business = await createTestBusiness(db, overrides);
  const owner = await createMemberWithSystemRole(business.id, 'Owner');
  return {
    business,
    owner,
    mediaPath: `/api/v1/businesses/${business.id}/media`,
  };
}

async function uploadTenantAsset(
  businessId: string,
  headers: Record<string, string>,
  filename = 'asset.png',
  buffer: Buffer = VALID_PNG,
  contentType = 'image/png',
): Promise<{ id: string; url: string }> {
  const res = await request(app)
    .post(`/api/v1/businesses/${businessId}/media`)
    .set(headers)
    .attach('file', buffer, { filename, contentType })
    .expect(201);

  return {
    id: res.body.data.media.id as string,
    url: res.body.data.media.url as string,
  };
}

beforeEach(async () => {
  await truncateAllTables(db);
});

afterAll(() => {
  marketplaceRateLimiter.resetKey('::ffff:127.0.0.1');
  marketplaceRateLimiter.resetKey('127.0.0.1');
  marketplaceBookingRateLimiter.resetKey('::ffff:127.0.0.1');
  marketplaceBookingRateLimiter.resetKey('127.0.0.1');
  marketplacePlaceIpRateLimiter.resetKey('::ffff:127.0.0.1');
  marketplacePlaceIpRateLimiter.resetKey('127.0.0.1');
});

describe('Media End-to-End Workflows Integration Tests (Slices 2–4 & Marketplace M6)', () => {
  describe('Slice 2 — Business Brand Logo', () => {
    it('sets, reads via GET /businesses/:id and GET /businesses/me, replaces, enforces ON DELETE RESTRICT, and removes logo', async () => {
      const { business, owner, mediaPath } = await createTenantFixture();

      const firstLogo = await uploadTenantAsset(business.id, owner.headers, 'logo-1.png');
      const secondLogo = await uploadTenantAsset(
        business.id,
        owner.headers,
        'logo-2.webp',
        VALID_WEBP,
        'image/webp',
      );

      // Attach first logo
      const setFirst = await request(app)
        .put(`/api/v1/businesses/${business.id}/logo`)
        .set(owner.headers)
        .send({ mediaFileId: firstLogo.id })
        .expect(200);

      expect(setFirst.body).toEqual({
        success: true,
        error: null,
        meta: {},
        data: {
          businessId: business.id,
          logoMediaId: firstLogo.id,
          logoUrl: firstLogo.url,
        },
      });

      // Verify GET /businesses/:businessId returns logoMediaId + logoUrl
      const byId = await request(app)
        .get(`/api/v1/businesses/${business.id}`)
        .set(owner.headers)
        .expect(200);

      expect(byId.body.data.business.logoMediaId).toBe(firstLogo.id);
      expect(byId.body.data.business.logoUrl).toBe(firstLogo.url);

      // Verify GET /businesses/me returns logoMediaId + logoUrl
      const myBusinesses = await request(app)
        .get('/api/v1/businesses/me')
        .set({ Authorization: owner.headers.Authorization })
        .expect(200);

      expect(myBusinesses.body.data.businesses).toHaveLength(1);
      expect(myBusinesses.body.data.businesses[0].logoMediaId).toBe(firstLogo.id);
      expect(myBusinesses.body.data.businesses[0].logoUrl).toBe(firstLogo.url);

      // Deleting the attached logo asset must be blocked (409 Conflict)
      await request(app).delete(`${mediaPath}/${firstLogo.id}`).set(owner.headers).expect(409);

      // Replace logo with second uploaded file
      const setSecond = await request(app)
        .put(`/api/v1/businesses/${business.id}/logo`)
        .set(owner.headers)
        .send({ mediaFileId: secondLogo.id })
        .expect(200);

      expect(setSecond.body.data).toEqual({
        businessId: business.id,
        logoMediaId: secondLogo.id,
        logoUrl: secondLogo.url,
      });

      // First logo is now unlocked for DELETE (200), while second logo is locked (409)
      await request(app).delete(`${mediaPath}/${firstLogo.id}`).set(owner.headers).expect(200);
      await request(app).delete(`${mediaPath}/${secondLogo.id}`).set(owner.headers).expect(409);

      // Clear logo -> unlocks second logo for DELETE (200)
      const cleared = await request(app)
        .delete(`/api/v1/businesses/${business.id}/logo`)
        .set(owner.headers)
        .expect(200);

      expect(cleared.body.data).toEqual({
        businessId: business.id,
        logoMediaId: null,
        logoUrl: null,
      });

      const byIdAfterClear = await request(app)
        .get(`/api/v1/businesses/${business.id}`)
        .set(owner.headers)
        .expect(200);

      expect(byIdAfterClear.body.data.business.logoMediaId).toBeNull();
      expect(byIdAfterClear.body.data.business.logoUrl).toBeNull();

      await request(app).delete(`${mediaPath}/${secondLogo.id}`).set(owner.headers).expect(200);
    });

    it('rejects cross-tenant media attach with 404 and Low role without business.update with 403', async () => {
      const tenantA = await createTenantFixture();
      const tenantB = await createTenantFixture();

      const assetA = await uploadTenantAsset(tenantA.business.id, tenantA.owner.headers, 'a.png');
      const assetB = await uploadTenantAsset(tenantB.business.id, tenantB.owner.headers, 'b.png');

      // Cross-tenant media attach (Tenant B's mediaId on Tenant A's logo) -> 404
      await request(app)
        .put(`/api/v1/businesses/${tenantA.business.id}/logo`)
        .set(tenantA.owner.headers)
        .send({ mediaFileId: assetB.id })
        .expect(404);

      // Staff without business.update (Low role) -> 403 on PUT & DELETE logo
      const lowMember = await createMemberWithSystemRole(tenantA.business.id, 'Low');
      await request(app)
        .put(`/api/v1/businesses/${tenantA.business.id}/logo`)
        .set(lowMember.headers)
        .send({ mediaFileId: assetA.id })
        .expect(403);

      await request(app)
        .delete(`/api/v1/businesses/${tenantA.business.id}/logo`)
        .set(lowMember.headers)
        .expect(403);
    });
  });

  describe('Slice 2 — Branch Venue Gallery & Branch Scoping', () => {
    it('supports primary cover attach, duplicate 409, primary swap without uq_branch_media_primary collision, atomic reorder, and detach unlocking media delete', async () => {
      const { business, owner, mediaPath } = await createTenantFixture();
      const branch = await createTestBranch(db, { businessId: business.id, name: 'Flagship' });
      const branchMediaPath = `/api/v1/businesses/${business.id}/branches/${branch.id}/media`;

      const photo1 = await uploadTenantAsset(
        business.id,
        owner.headers,
        'cover-1.jpg',
        VALID_JPEG,
        'image/jpeg',
      );
      const photo2 = await uploadTenantAsset(business.id, owner.headers, 'gallery-2.png');
      const photo3 = await uploadTenantAsset(
        business.id,
        owner.headers,
        'cover-3.webp',
        VALID_WEBP,
        'image/webp',
      );

      // Attach primary cover (201)
      const attach1 = await request(app)
        .post(branchMediaPath)
        .set(owner.headers)
        .send({ mediaFileId: photo1.id, purpose: 'cover_image', sortOrder: 0, isPrimary: true })
        .expect(201);

      expect(attach1.body.data.media.mediaFileId).toBe(photo1.id);
      expect(attach1.body.data.media.isPrimary).toBe(true);
      expect(attach1.body.data.media.url).toBe(photo1.url);

      // Duplicate attach -> 409 Conflict
      await request(app)
        .post(branchMediaPath)
        .set(owner.headers)
        .send({ mediaFileId: photo1.id, purpose: 'gallery_image', sortOrder: 1, isPrimary: false })
        .expect(409);

      // Attach gallery photo (201)
      await request(app)
        .post(branchMediaPath)
        .set(owner.headers)
        .send({ mediaFileId: photo2.id, purpose: 'gallery_image', sortOrder: 1, isPrimary: false })
        .expect(201);

      // Attach a new primary cover (isPrimary: true) — swaps primary cleanly without uq_branch_media_primary error
      const attach3 = await request(app)
        .post(branchMediaPath)
        .set(owner.headers)
        .send({ mediaFileId: photo3.id, purpose: 'cover_image', sortOrder: 0, isPrimary: true })
        .expect(201);

      expect(attach3.body.data.media.isPrimary).toBe(true);

      // Reorder & swap primary to photo2 via PATCH /:branchId/media/order
      const reordered = await request(app)
        .patch(`${branchMediaPath}/order`)
        .set(owner.headers)
        .send({
          items: [
            { mediaFileId: photo2.id, purpose: 'cover_image', sortOrder: 0, isPrimary: true },
            { mediaFileId: photo1.id, purpose: 'gallery_image', sortOrder: 1, isPrimary: false },
            { mediaFileId: photo3.id, purpose: 'gallery_image', sortOrder: 2, isPrimary: false },
          ],
        })
        .expect(200);

      expect(reordered.body.data.media.map((m: { mediaFileId: string }) => m.mediaFileId)).toEqual([
        photo2.id,
        photo1.id,
        photo3.id,
      ]);
      expect(reordered.body.data.media[0].isPrimary).toBe(true);
      expect(reordered.body.data.media[1].isPrimary).toBe(false);
      expect(reordered.body.data.media[2].isPrimary).toBe(false);

      // GET persists exact order
      const listed = await request(app).get(branchMediaPath).set(owner.headers).expect(200);
      expect(listed.body.meta.total).toBe(3);
      expect(listed.body.data.media.map((m: { mediaFileId: string }) => m.mediaFileId)).toEqual([
        photo2.id,
        photo1.id,
        photo3.id,
      ]);

      // Attached media cannot be deleted (409) until detached
      await request(app).delete(`${mediaPath}/${photo3.id}`).set(owner.headers).expect(409);

      // Detach photo3 -> 200 and unlocks DELETE /media/:photo3Id
      const detached = await request(app)
        .delete(`${branchMediaPath}/${photo3.id}`)
        .set(owner.headers)
        .expect(200);

      expect(detached.body.data).toEqual({
        branchId: branch.id,
        mediaFileId: photo3.id,
        detached: true,
      });

      await request(app).delete(`${mediaPath}/${photo3.id}`).set(owner.headers).expect(200);
    });

    it('enforces branch-scoping: non-owner with branch.update assigned only to Branch A gets 403 on Branch B while Owner succeeds on both', async () => {
      const { business, owner } = await createTenantFixture();
      const branchA = await createTestBranch(db, { businessId: business.id, name: 'Branch A' });
      const branchB = await createTestBranch(db, { businessId: business.id, name: 'Branch B' });

      const assetA = await uploadTenantAsset(business.id, owner.headers, 'branch-a.png');
      const assetB = await uploadTenantAsset(business.id, owner.headers, 'branch-b.png');

      // Non-owner manager (High role has branch.update) assigned strictly to Branch A
      const manager = await createMemberWithSystemRole(business.id, 'High');
      const managerStaff = await createTestStaffMember(db, {
        businessId: business.id,
        businessMemberId: manager.member.id,
        displayName: 'Branch A Manager',
      });
      await db.insert(staffBranchAssignments).values({
        businessId: business.id,
        staffMemberId: managerStaff.id,
        branchId: branchA.id,
        isPrimary: true,
      });

      const branchAPath = `/api/v1/businesses/${business.id}/branches/${branchA.id}/media`;
      const branchBPath = `/api/v1/businesses/${business.id}/branches/${branchB.id}/media`;

      // Owner succeeds on both Branch A and Branch B
      await request(app)
        .post(branchBPath)
        .set(owner.headers)
        .send({ mediaFileId: assetB.id, purpose: 'cover_image', sortOrder: 0, isPrimary: true })
        .expect(201);
      await request(app).get(branchBPath).set(owner.headers).expect(200);

      // Manager succeeds on assigned Branch A
      await request(app)
        .post(branchAPath)
        .set(manager.headers)
        .send({ mediaFileId: assetA.id, purpose: 'cover_image', sortOrder: 0, isPrimary: true })
        .expect(201);
      await request(app).get(branchAPath).set(manager.headers).expect(200);

      // Manager gets 403 trying to list, attach, reorder, or detach media on unassigned Branch B
      await request(app).get(branchBPath).set(manager.headers).expect(403);
      await request(app)
        .post(branchBPath)
        .set(manager.headers)
        .send({ mediaFileId: assetA.id, purpose: 'gallery_image', sortOrder: 1, isPrimary: false })
        .expect(403);
      await request(app)
        .patch(`${branchBPath}/order`)
        .set(manager.headers)
        .send({
          items: [
            { mediaFileId: assetB.id, purpose: 'cover_image', sortOrder: 0, isPrimary: true },
          ],
        })
        .expect(403);
      await request(app).delete(`${branchBPath}/${assetB.id}`).set(manager.headers).expect(403);

      // Owner can still reorder and detach on Branch B
      await request(app)
        .patch(`${branchBPath}/order`)
        .set(owner.headers)
        .send({
          items: [
            { mediaFileId: assetB.id, purpose: 'cover_image', sortOrder: 0, isPrimary: true },
          ],
        })
        .expect(200);
      await request(app).delete(`${branchBPath}/${assetB.id}`).set(owner.headers).expect(200);
    });
  });

  describe('Slice 3 — Staff Avatar & Portfolio', () => {
    it('sets and hydrates staff avatarMediaId across PATCH, GET /staff, and GET /staff/:id, blocks media delete (409), and rejects foreign/unknown mediaId with 404', async () => {
      const tenantA = await createTenantFixture();
      const tenantB = await createTenantFixture();

      const staff = await createTestStaffMember(db, {
        businessId: tenantA.business.id,
        displayName: 'Alex Stylist',
      });

      const avatarA = await uploadTenantAsset(
        tenantA.business.id,
        tenantA.owner.headers,
        'avatar.png',
      );
      const assetB = await uploadTenantAsset(
        tenantB.business.id,
        tenantB.owner.headers,
        'other.png',
      );

      const staffPath = `/api/v1/businesses/${tenantA.business.id}/staff`;

      // Foreign-tenant mediaId -> 404 (never 500)
      await request(app)
        .patch(`${staffPath}/${staff.id}`)
        .set(tenantA.owner.headers)
        .send({ avatarMediaId: assetB.id })
        .expect(404);

      // Unknown UUID -> 404 (never 500)
      await request(app)
        .patch(`${staffPath}/${staff.id}`)
        .set(tenantA.owner.headers)
        .send({ avatarMediaId: randomUUID() })
        .expect(404);

      // Valid tenant avatarMediaId -> returns avatarUrl on PATCH
      const patched = await request(app)
        .patch(`${staffPath}/${staff.id}`)
        .set(tenantA.owner.headers)
        .send({ avatarMediaId: avatarA.id })
        .expect(200);

      expect(patched.body.data.staff.avatarMediaId).toBe(avatarA.id);
      expect(patched.body.data.staff.avatarUrl).toBe(avatarA.url);

      // GET /staff hydrates avatarUrl
      const listRes = await request(app).get(staffPath).set(tenantA.owner.headers).expect(200);
      const foundInList = listRes.body.data.staff.find((s: { id: string }) => s.id === staff.id);
      expect(foundInList?.avatarMediaId).toBe(avatarA.id);
      expect(foundInList?.avatarUrl).toBe(avatarA.url);

      // GET /staff/:staffMemberId hydrates avatarUrl
      const detailRes = await request(app)
        .get(`${staffPath}/${staff.id}`)
        .set(tenantA.owner.headers)
        .expect(200);
      expect(detailRes.body.data.staff.avatarMediaId).toBe(avatarA.id);
      expect(detailRes.body.data.staff.avatarUrl).toBe(avatarA.url);

      // ON DELETE RESTRICT blocks DELETE /media/:avatarId (409)
      await request(app)
        .delete(`${tenantA.mediaPath}/${avatarA.id}`)
        .set(tenantA.owner.headers)
        .expect(409);

      // Clearing avatarMediaId unlocks DELETE /media/:avatarId (200)
      await request(app)
        .patch(`${staffPath}/${staff.id}`)
        .set(tenantA.owner.headers)
        .send({ avatarMediaId: null })
        .expect(200);

      await request(app)
        .delete(`${tenantA.mediaPath}/${avatarA.id}`)
        .set(tenantA.owner.headers)
        .expect(200);
    });

    it('supports full staff portfolio CRUD, foreign-tenant serviceId rejection (404), duplicate 409, ordered GET, and unlock on delete', async () => {
      const tenantA = await createTenantFixture();
      const tenantB = await createTenantFixture();

      const staff = await createTestStaffMember(db, {
        businessId: tenantA.business.id,
        displayName: 'Maya Colorist',
      });
      const serviceA = await createTestService(db, {
        businessId: tenantA.business.id,
        name: 'Balayage',
      });
      const serviceB = await createTestService(db, {
        businessId: tenantB.business.id,
        name: 'Foreign Cut',
      });

      const work1 = await uploadTenantAsset(
        tenantA.business.id,
        tenantA.owner.headers,
        'work-1.jpg',
        VALID_JPEG,
        'image/jpeg',
      );
      const work2 = await uploadTenantAsset(
        tenantA.business.id,
        tenantA.owner.headers,
        'work-2.png',
      );

      const portfolioPath = `/api/v1/businesses/${tenantA.business.id}/staff/${staff.id}/portfolio`;

      // Foreign-tenant serviceId -> 404
      await request(app)
        .post(portfolioPath)
        .set(tenantA.owner.headers)
        .send({
          mediaFileId: work1.id,
          serviceId: serviceB.id,
          caption: 'Cross-tenant tag',
          displayOrder: 0,
        })
        .expect(404);

      // Valid add with serviceId + caption -> 201
      const added1 = await request(app)
        .post(portfolioPath)
        .set(tenantA.owner.headers)
        .send({
          mediaFileId: work1.id,
          serviceId: serviceA.id,
          caption: 'Warm honey balayage',
          displayOrder: 2,
        })
        .expect(201);

      expect(added1.body.data.item).toMatchObject({
        staffMemberId: staff.id,
        mediaFileId: work1.id,
        serviceId: serviceA.id,
        caption: 'Warm honey balayage',
        displayOrder: 2,
        url: work1.url,
      });

      // Duplicate attach -> 409
      await request(app)
        .post(portfolioPath)
        .set(tenantA.owner.headers)
        .send({ mediaFileId: work1.id, displayOrder: 3 })
        .expect(409);

      // Add second item with lower displayOrder
      await request(app)
        .post(portfolioPath)
        .set(tenantA.owner.headers)
        .send({ mediaFileId: work2.id, caption: 'Gloss finish', displayOrder: 1 })
        .expect(201);

      // PATCH updates caption & displayOrder so work1 moves before work2
      const updated1 = await request(app)
        .patch(`${portfolioPath}/${work1.id}`)
        .set(tenantA.owner.headers)
        .send({ caption: 'Signature balayage', displayOrder: 0 })
        .expect(200);

      expect(updated1.body.data.item.caption).toBe('Signature balayage');
      expect(updated1.body.data.item.displayOrder).toBe(0);

      // GET returns ordered items with url
      const listed = await request(app).get(portfolioPath).set(tenantA.owner.headers).expect(200);
      expect(listed.body.data.portfolio.map((p: { mediaFileId: string }) => p.mediaFileId)).toEqual(
        [work1.id, work2.id],
      );
      expect(listed.body.data.portfolio[0].url).toBe(work1.url);
      expect(listed.body.data.portfolio[1].url).toBe(work2.url);

      // Attached portfolio item blocks DELETE /media/:id (409)
      await request(app)
        .delete(`${tenantA.mediaPath}/${work1.id}`)
        .set(tenantA.owner.headers)
        .expect(409);

      // DELETE portfolio item -> 200 and unlocks DELETE /media/:id
      const removed = await request(app)
        .delete(`${portfolioPath}/${work1.id}`)
        .set(tenantA.owner.headers)
        .expect(200);

      expect(removed.body.data).toEqual({
        staffMemberId: staff.id,
        mediaFileId: work1.id,
        removed: true,
      });

      await request(app)
        .delete(`${tenantA.mediaPath}/${work1.id}`)
        .set(tenantA.owner.headers)
        .expect(200);
    });
  });

  describe('Slice 3 — Service Media', () => {
    it('supports attach primary + gallery, duplicate 409, primary swap via reorder, ordered GET, detach unlock, and cross-tenant 404', async () => {
      const tenantA = await createTenantFixture();
      const tenantB = await createTenantFixture();

      const service = await createTestService(db, {
        businessId: tenantA.business.id,
        name: 'Signature Facial',
      });

      const img1 = await uploadTenantAsset(tenantA.business.id, tenantA.owner.headers, 'svc-1.png');
      const img2 = await uploadTenantAsset(
        tenantA.business.id,
        tenantA.owner.headers,
        'svc-2.webp',
        VALID_WEBP,
        'image/webp',
      );
      const foreignImg = await uploadTenantAsset(
        tenantB.business.id,
        tenantB.owner.headers,
        'foreign.png',
      );

      const serviceMediaPath = `/api/v1/businesses/${tenantA.business.id}/services/${service.id}/media`;

      // Cross-tenant mediaId -> 404
      await request(app)
        .post(serviceMediaPath)
        .set(tenantA.owner.headers)
        .send({ mediaFileId: foreignImg.id, purpose: 'cover_image', sortOrder: 0, isPrimary: true })
        .expect(404);

      // Attach primary + gallery (201)
      const attached1 = await request(app)
        .post(serviceMediaPath)
        .set(tenantA.owner.headers)
        .send({ mediaFileId: img1.id, purpose: 'cover_image', sortOrder: 0, isPrimary: true })
        .expect(201);
      expect(attached1.body.data.item.url).toBe(img1.url);

      // Duplicate attach -> 409
      await request(app)
        .post(serviceMediaPath)
        .set(tenantA.owner.headers)
        .send({ mediaFileId: img1.id, purpose: 'gallery_image', sortOrder: 1, isPrimary: false })
        .expect(409);

      await request(app)
        .post(serviceMediaPath)
        .set(tenantA.owner.headers)
        .send({ mediaFileId: img2.id, purpose: 'gallery_image', sortOrder: 1, isPrimary: false })
        .expect(201);

      // Reorder & swap primary to img2 -> 200 without uq_service_media_primary collision
      const reordered = await request(app)
        .patch(`${serviceMediaPath}/order`)
        .set(tenantA.owner.headers)
        .send({
          items: [
            { mediaFileId: img2.id, purpose: 'cover_image', sortOrder: 0, isPrimary: true },
            { mediaFileId: img1.id, purpose: 'gallery_image', sortOrder: 1, isPrimary: false },
          ],
        })
        .expect(200);

      expect(reordered.body.data.media.map((m: { mediaFileId: string }) => m.mediaFileId)).toEqual([
        img2.id,
        img1.id,
      ]);
      expect(reordered.body.data.media[0].isPrimary).toBe(true);
      expect(reordered.body.data.media[1].isPrimary).toBe(false);

      // GET returns ordered list with urls
      const listed = await request(app)
        .get(serviceMediaPath)
        .set(tenantA.owner.headers)
        .expect(200);
      expect(listed.body.data.media.map((m: { mediaFileId: string }) => m.mediaFileId)).toEqual([
        img2.id,
        img1.id,
      ]);
      expect(listed.body.data.media[0].url).toBe(img2.url);

      // Attached media cannot be deleted (409) until detached
      await request(app)
        .delete(`${tenantA.mediaPath}/${img1.id}`)
        .set(tenantA.owner.headers)
        .expect(409);

      // Detach -> 200 and unlocks media delete
      const detached = await request(app)
        .delete(`${serviceMediaPath}/${img1.id}`)
        .set(tenantA.owner.headers)
        .expect(200);
      expect(detached.body.data).toEqual({
        serviceId: service.id,
        mediaFileId: img1.id,
        removed: true,
      });

      await request(app)
        .delete(`${tenantA.mediaPath}/${img1.id}`)
        .set(tenantA.owner.headers)
        .expect(200);
    });
  });

  describe('Slice 4 — Personal User Profile Avatar', () => {
    it('uploads valid PNG, rejects spoofed SVG, replaces & deletes old personal media_files row, removes avatar cleanly, and guards PATCH /auth/me', async () => {
      const user = await createTestUser(db, {
        firstName: 'Nadia',
        lastName: 'Khan',
        primaryPhone: nextPhone(),
      });
      const token = generateTestJwtToken(
        { userId: user.id, email: user.primaryEmail },
        config.secret.jwt,
      );
      const authHeader = { Authorization: `Bearer ${token}` };

      // Spoofed SVG upload -> 400
      const svgRes = await request(app)
        .post('/api/v1/auth/me/avatar')
        .set(authHeader)
        .attach('file', Buffer.from('<svg onload=alert(1)></svg>'), {
          filename: 'avatar.png',
          contentType: 'image/png',
        })
        .expect(400);
      expect(svgRes.body.success).toBe(false);
      expect(svgRes.body.error.code).toBe('VALIDATION_ERROR');

      // Upload first valid PNG -> 200
      const upload1 = await request(app)
        .post('/api/v1/auth/me/avatar')
        .set(authHeader)
        .attach('file', VALID_PNG, { filename: 'me-1.png', contentType: 'image/png' })
        .expect(200);

      const firstAvatarId: string = upload1.body.data.avatar.id;
      const firstAvatarUrl: string = upload1.body.data.avatar.url;
      expect(firstAvatarUrl).toContain(`/users/${user.id}/`);
      expect(upload1.body.data.user.avatarUrl).toBe(firstAvatarUrl);

      // GET /api/v1/auth/me reflects platform avatarUrl
      const me1 = await request(app).get('/api/v1/auth/me').set(authHeader).expect(200);
      expect(me1.body.data.user.avatarUrl).toBe(firstAvatarUrl);

      const rowsAfterFirst = await db
        .select()
        .from(mediaFiles)
        .where(and(isNull(mediaFiles.businessId), eq(mediaFiles.uploadedByUserId, user.id)));
      expect(rowsAfterFirst).toHaveLength(1);
      expect(rowsAfterFirst[0]?.id).toBe(firstAvatarId);

      // Upload second avatar -> replaces avatarUrl AND removes the old personal media_files row
      const upload2 = await request(app)
        .post('/api/v1/auth/me/avatar')
        .set(authHeader)
        .attach('file', VALID_WEBP, { filename: 'me-2.webp', contentType: 'image/webp' })
        .expect(200);

      const secondAvatarId: string = upload2.body.data.avatar.id;
      const secondAvatarUrl: string = upload2.body.data.avatar.url;
      expect(secondAvatarId).not.toBe(firstAvatarId);
      expect(secondAvatarUrl).toContain(`/users/${user.id}/`);
      expect(upload2.body.data.user.avatarUrl).toBe(secondAvatarUrl);

      const rowsAfterSecond = await db
        .select()
        .from(mediaFiles)
        .where(and(isNull(mediaFiles.businessId), eq(mediaFiles.uploadedByUserId, user.id)));
      expect(rowsAfterSecond).toHaveLength(1);
      expect(rowsAfterSecond[0]?.id).toBe(secondAvatarId);

      // DELETE /api/v1/auth/me/avatar sets avatarUrl: null AND removes the media_files row
      const removed = await request(app)
        .delete('/api/v1/auth/me/avatar')
        .set(authHeader)
        .expect(200);
      expect(removed.body.data.user.avatarUrl).toBeNull();

      const rowsAfterDelete = await db
        .select()
        .from(mediaFiles)
        .where(and(isNull(mediaFiles.businessId), eq(mediaFiles.uploadedByUserId, user.id)));
      expect(rowsAfterDelete).toHaveLength(0);

      // PATCH /api/v1/auth/me rejects non-null external avatarUrl -> 400
      await request(app)
        .patch('/api/v1/auth/me')
        .set(authHeader)
        .send({
          firstName: 'Nadia',
          lastName: 'Khan',
          avatarUrl: 'https://evil.example/a.png',
        })
        .expect(400);

      // PATCH /api/v1/auth/me accepts avatarUrl: null -> 200
      const patched = await request(app)
        .patch('/api/v1/auth/me')
        .set(authHeader)
        .send({
          firstName: 'Nadia',
          lastName: 'Updated',
          avatarUrl: null,
        })
        .expect(200);
      expect(patched.body.data.user.lastName).toBe('Updated');
      expect(patched.body.data.user.avatarUrl).toBeNull();
    });
  });

  describe('Marketplace M6 Visuals & Public Leakage Guard', () => {
    it('hydrates logoUrl, per-branch coverImageUrl & gallery, service coverImageUrl & media, staff avatarUrl & portfolio, excludes unpublished branches, and never exposes non-available media', async () => {
      const { business, owner } = await createTenantFixture({
        name: 'Lumiere Beauty Lounge',
        slug: 'lumiere-beauty-lounge',
      });

      // Publish the salon
      await db
        .update(businesses)
        .set({ status: 'active', isPublished: true })
        .where(eq(businesses.id, business.id));

      // Create 2 published branches + 1 unpublished branch
      const branch1 = await createTestBranch(db, {
        businessId: business.id,
        name: 'Lumiere Downtown',
        city: 'Lahore',
        countryCode: 'PK',
        status: 'active',
      });
      const branch2 = await createTestBranch(db, {
        businessId: business.id,
        name: 'Lumiere Uptown',
        city: 'Lahore',
        countryCode: 'PK',
        status: 'active',
      });
      const unpublishedBranch = await createTestBranch(db, {
        businessId: business.id,
        name: 'Lumiere Secret Draft',
        city: 'Lahore',
        countryCode: 'PK',
        status: 'active',
      });

      await db
        .update(branches)
        .set({ isPublished: true })
        .where(inArray(branches.id, [branch1.id, branch2.id]));
      await db
        .update(branches)
        .set({ isPublished: false })
        .where(eq(branches.id, unpublishedBranch.id));

      // Create bookable service and active staff member
      const service = await createTestService(db, {
        businessId: business.id,
        name: 'Keratin Treatment',
        isActive: true,
        isBookable: true,
      });
      const stylist = await createTestStaffMember(db, {
        businessId: business.id,
        displayName: 'Zara Stylist',
        status: 'active',
      });

      // Upload all assets via real API
      const logoAsset = await uploadTenantAsset(business.id, owner.headers, 'brand-logo.png');
      const b1Cover = await uploadTenantAsset(
        business.id,
        owner.headers,
        'b1-cover.jpg',
        VALID_JPEG,
        'image/jpeg',
      );
      const b1Gallery = await uploadTenantAsset(business.id, owner.headers, 'b1-gallery.png');
      const b2Cover = await uploadTenantAsset(
        business.id,
        owner.headers,
        'b2-cover.webp',
        VALID_WEBP,
        'image/webp',
      );
      const unpubPhoto = await uploadTenantAsset(business.id, owner.headers, 'secret-branch.png');
      const svcCover = await uploadTenantAsset(
        business.id,
        owner.headers,
        'svc-cover.jpg',
        VALID_JPEG,
        'image/jpeg',
      );
      const svcGallery = await uploadTenantAsset(business.id, owner.headers, 'svc-gallery.png');
      const staffAvatar = await uploadTenantAsset(business.id, owner.headers, 'zara-avatar.png');
      const portfolio1 = await uploadTenantAsset(
        business.id,
        owner.headers,
        'work-a.jpg',
        VALID_JPEG,
        'image/jpeg',
      );
      const portfolio2 = await uploadTenantAsset(
        business.id,
        owner.headers,
        'work-b.webp',
        VALID_WEBP,
        'image/webp',
      );

      // Attach business logo
      await request(app)
        .put(`/api/v1/businesses/${business.id}/logo`)
        .set(owner.headers)
        .send({ mediaFileId: logoAsset.id })
        .expect(200);

      // Attach Branch 1 primary cover + gallery
      await request(app)
        .post(`/api/v1/businesses/${business.id}/branches/${branch1.id}/media`)
        .set(owner.headers)
        .send({ mediaFileId: b1Cover.id, purpose: 'cover_image', sortOrder: 0, isPrimary: true })
        .expect(201);
      await request(app)
        .post(`/api/v1/businesses/${business.id}/branches/${branch1.id}/media`)
        .set(owner.headers)
        .send({
          mediaFileId: b1Gallery.id,
          purpose: 'gallery_image',
          sortOrder: 1,
          isPrimary: false,
        })
        .expect(201);

      // Attach Branch 2 distinct primary cover
      await request(app)
        .post(`/api/v1/businesses/${business.id}/branches/${branch2.id}/media`)
        .set(owner.headers)
        .send({ mediaFileId: b2Cover.id, purpose: 'cover_image', sortOrder: 0, isPrimary: true })
        .expect(201);

      // Attach photo to unpublished branch
      await request(app)
        .post(`/api/v1/businesses/${business.id}/branches/${unpublishedBranch.id}/media`)
        .set(owner.headers)
        .send({ mediaFileId: unpubPhoto.id, purpose: 'cover_image', sortOrder: 0, isPrimary: true })
        .expect(201);

      // Attach service cover + gallery
      await request(app)
        .post(`/api/v1/businesses/${business.id}/services/${service.id}/media`)
        .set(owner.headers)
        .send({ mediaFileId: svcCover.id, purpose: 'cover_image', sortOrder: 0, isPrimary: true })
        .expect(201);
      await request(app)
        .post(`/api/v1/businesses/${business.id}/services/${service.id}/media`)
        .set(owner.headers)
        .send({
          mediaFileId: svcGallery.id,
          purpose: 'gallery_image',
          sortOrder: 1,
          isPrimary: false,
        })
        .expect(201);

      // Attach staff avatar + portfolio (explicitly ordered)
      await request(app)
        .patch(`/api/v1/businesses/${business.id}/staff/${stylist.id}`)
        .set(owner.headers)
        .send({ avatarMediaId: staffAvatar.id })
        .expect(200);
      await request(app)
        .post(`/api/v1/businesses/${business.id}/staff/${stylist.id}/portfolio`)
        .set(owner.headers)
        .send({
          mediaFileId: portfolio2.id,
          serviceId: service.id,
          caption: 'Second look',
          displayOrder: 2,
        })
        .expect(201);
      await request(app)
        .post(`/api/v1/businesses/${business.id}/staff/${stylist.id}/portfolio`)
        .set(owner.headers)
        .send({
          mediaFileId: portfolio1.id,
          serviceId: service.id,
          caption: 'First look',
          displayOrder: 0,
        })
        .expect(201);

      // 1. GET /api/v1/marketplace/search
      const searchRes = await request(app)
        .get('/api/v1/marketplace/search')
        .query({ city: 'lahore' })
        .expect(200);

      expect(searchRes.body.success).toBe(true);
      expect(searchRes.body.data).toHaveLength(2);
      const searchIds = searchRes.body.data.map((item: { branchId: string }) => item.branchId);
      expect(searchIds).toContain(branch1.id);
      expect(searchIds).toContain(branch2.id);
      expect(searchIds).not.toContain(unpublishedBranch.id);

      const card1 = searchRes.body.data.find(
        (item: { branchId: string }) => item.branchId === branch1.id,
      );
      const card2 = searchRes.body.data.find(
        (item: { branchId: string }) => item.branchId === branch2.id,
      );
      expect(card1.logoUrl).toBe(logoAsset.url);
      expect(card1.coverImageUrl).toBe(b1Cover.url);
      expect(card2.logoUrl).toBe(logoAsset.url);
      expect(card2.coverImageUrl).toBe(b2Cover.url);
      expect(card1.coverImageUrl).not.toBe(card2.coverImageUrl);

      // 2. GET /api/v1/marketplace/businesses/:slug
      const slugRes = await request(app)
        .get('/api/v1/marketplace/businesses/lumiere-beauty-lounge')
        .expect(200);

      const profile = slugRes.body.data;
      expect(profile.logoUrl).toBe(logoAsset.url);
      expect(profile.branches).toHaveLength(2);
      expect(profile.branches.map((b: { id: string }) => b.id)).not.toContain(unpublishedBranch.id);

      const pubBranch1 = profile.branches.find((b: { id: string }) => b.id === branch1.id);
      expect(pubBranch1.coverImageUrl).toBe(b1Cover.url);
      expect(pubBranch1.gallery.map((g: { mediaFileId: string }) => g.mediaFileId)).toEqual([
        b1Cover.id,
        b1Gallery.id,
      ]);
      expect(pubBranch1.gallery[0].url).toBe(b1Cover.url);
      expect(pubBranch1.gallery[1].url).toBe(b1Gallery.url);

      const pubBranch2 = profile.branches.find((b: { id: string }) => b.id === branch2.id);
      expect(pubBranch2.coverImageUrl).toBe(b2Cover.url);

      const pubService = profile.services.find((s: { id: string }) => s.id === service.id);
      expect(pubService.coverImageUrl).toBe(svcCover.url);
      expect(pubService.media.map((m: { mediaFileId: string }) => m.mediaFileId)).toEqual([
        svcCover.id,
        svcGallery.id,
      ]);

      const pubStaff = profile.staff.find((s: { id: string }) => s.id === stylist.id);
      expect(pubStaff.avatarUrl).toBe(staffAvatar.url);
      expect(pubStaff.portfolio.map((p: { mediaFileId: string }) => p.mediaFileId)).toEqual([
        portfolio1.id,
        portfolio2.id,
      ]);
      expect(pubStaff.portfolio[0].caption).toBe('First look');
      expect(pubStaff.portfolio[0].url).toBe(portfolio1.url);

      // 3. GET /api/v1/marketplace/businesses (directory list)
      const listRes = await request(app).get('/api/v1/marketplace/businesses').expect(200);
      expect(listRes.body.data).toHaveLength(1);
      expect(listRes.body.data[0].logoUrl).toBe(logoAsset.url);
      expect(listRes.body.data[0].branches).toHaveLength(2);
      expect(listRes.body.data[0].services[0].coverImageUrl).toBe(svcCover.url);
      expect(listRes.body.data[0].staff[0].avatarUrl).toBe(staffAvatar.url);
      expect(listRes.body.data[0].staff[0].portfolio).toHaveLength(2);

      // 4. Public leakage guard: simulate media_files.status = 'failed' directly in Postgres
      await db
        .update(mediaFiles)
        .set({ status: 'failed' })
        .where(
          inArray(mediaFiles.id, [
            logoAsset.id,
            b1Cover.id,
            b2Cover.id,
            svcCover.id,
            staffAvatar.id,
            portfolio1.id,
          ]),
        );

      const searchAfterFailure = await request(app)
        .get('/api/v1/marketplace/search')
        .query({ city: 'lahore' })
        .expect(200);

      const failedCard1 = searchAfterFailure.body.data.find(
        (item: { branchId: string }) => item.branchId === branch1.id,
      );
      const failedCard2 = searchAfterFailure.body.data.find(
        (item: { branchId: string }) => item.branchId === branch2.id,
      );

      // Logo must be null (never leaks failed logoAsset URL)
      expect(failedCard1.logoUrl).toBeNull();
      expect(failedCard2.logoUrl).toBeNull();
      // Branch 1 falls back cleanly to its available secondary gallery photo; never leaks b1Cover
      expect(failedCard1.coverImageUrl).toBe(b1Gallery.url);
      // Branch 2 had only the failed cover -> falls back cleanly to null
      expect(failedCard2.coverImageUrl).toBeNull();

      const slugAfterFailure = await request(app)
        .get('/api/v1/marketplace/businesses/lumiere-beauty-lounge')
        .expect(200);

      const degradedProfile = slugAfterFailure.body.data;
      expect(degradedProfile.logoUrl).toBeNull();

      const degradedBranch1 = degradedProfile.branches.find(
        (b: { id: string }) => b.id === branch1.id,
      );
      expect(degradedBranch1.coverImageUrl).toBe(b1Gallery.url);
      expect(degradedBranch1.gallery.map((g: { mediaFileId: string }) => g.mediaFileId)).toEqual([
        b1Gallery.id,
      ]);

      const degradedBranch2 = degradedProfile.branches.find(
        (b: { id: string }) => b.id === branch2.id,
      );
      expect(degradedBranch2.coverImageUrl).toBeNull();
      expect(degradedBranch2.gallery).toEqual([]);

      const degradedService = degradedProfile.services.find(
        (s: { id: string }) => s.id === service.id,
      );
      expect(degradedService.coverImageUrl).toBe(svcGallery.url);
      expect(degradedService.media.map((m: { mediaFileId: string }) => m.mediaFileId)).toEqual([
        svcGallery.id,
      ]);

      const degradedStaff = degradedProfile.staff.find((s: { id: string }) => s.id === stylist.id);
      expect(degradedStaff.avatarUrl).toBeNull();
      expect(degradedStaff.portfolio.map((p: { mediaFileId: string }) => p.mediaFileId)).toEqual([
        portfolio2.id,
      ]);
    });
  });
});
