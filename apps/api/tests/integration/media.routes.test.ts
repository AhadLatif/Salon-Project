import { createHash, randomUUID } from 'node:crypto';
import { config } from '@salon/config';
import {
  branchMedia,
  businessMedia,
  businessRolePermissions,
  db,
  mediaFiles,
  permissions,
} from '@salon/database';
import { DEFAULT_SYSTEM_ROLES } from '@salon/shared';
import {
  createTestBranch,
  createTestBusiness,
  createTestBusinessMember,
  createTestRole,
  createTestUser,
  generateTestJwtToken,
  truncateAllTables,
} from '@salon/testing';
import { and, eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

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

let phoneSequence = 1000;
function nextPhone(): string {
  phoneSequence += 1;
  return `+1415555${String(phoneSequence).padStart(4, '0')}`;
}

function mediaBasePath(businessId: string): string {
  return `/api/v1/businesses/${businessId}/media`;
}

function sha256Hex(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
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

async function createTenantFixture() {
  const business = await createTestBusiness(db);
  const owner = await createMemberWithSystemRole(business.id, 'Owner');
  return {
    business,
    owner,
    basePath: mediaBasePath(business.id),
  };
}

beforeEach(async () => {
  await truncateAllTables(db);
});

describe('Media Routes Integration Tests (Slice 1)', () => {
  describe('1. Happy path CRUD & presenter contract', () => {
    it('uploads valid JPEG, PNG, and WebP buffers with expected envelope and omits storageKey', async () => {
      const { business, owner, basePath } = await createTenantFixture();

      const cases = [
        {
          buffer: VALID_JPEG,
          filename: 'hero.jpg',
          contentType: 'image/jpeg',
          expectedMime: 'image/jpeg',
          expectedExt: 'jpg',
        },
        {
          buffer: VALID_PNG,
          filename: 'logo.png',
          contentType: 'image/png',
          expectedMime: 'image/png',
          expectedExt: 'png',
        },
        {
          buffer: VALID_WEBP,
          filename: 'banner.webp',
          contentType: 'image/webp',
          expectedMime: 'image/webp',
          expectedExt: 'webp',
        },
      ] as const;

      for (const item of cases) {
        const res = await request(app)
          .post(basePath)
          .set(owner.headers)
          .attach('file', item.buffer, {
            filename: item.filename,
            contentType: item.contentType,
          })
          .expect(201);

        expect(res.body).toEqual({
          success: true,
          error: null,
          meta: {},
          data: {
            media: {
              id: expect.any(String),
              businessId: business.id,
              uploadedByUserId: owner.user.id,
              originalFilename: item.filename,
              mimeType: item.expectedMime,
              fileSizeBytes: item.buffer.length,
              checksumSha256: sha256Hex(item.buffer),
              status: 'available',
              url: expect.stringContaining(`/tenants/${business.id}/`),
              createdAt: expect.any(String),
              updatedAt: expect.any(String),
            },
          },
        });

        const media = res.body.data.media;
        expect(media).not.toHaveProperty('storageKey');
        expect(media.url).toMatch(
          new RegExp(`/tenants/${business.id}/${media.id}\\.${item.expectedExt}$`),
        );
      }

      const persistedRows = await db
        .select()
        .from(mediaFiles)
        .where(eq(mediaFiles.businessId, business.id));
      expect(persistedRows).toHaveLength(3);
    });

    it('lists media newest-first with pagination metadata, default available filter, and explicit status filter', async () => {
      const { business, owner, basePath } = await createTenantFixture();

      const uploadedIds: string[] = [];
      for (const name of ['first.png', 'second.png', 'third.png']) {
        const res = await request(app)
          .post(basePath)
          .set(owner.headers)
          .attach('file', VALID_PNG, { filename: name, contentType: 'image/png' })
          .expect(201);
        uploadedIds.push(res.body.data.media.id);
      }

      // Set deterministic distinct timestamps to verify newest-first ordering unambiguously.
      const baseTime = new Date('2027-01-01T10:00:00.000Z').getTime();
      for (let i = 0; i < uploadedIds.length; i++) {
        const id = uploadedIds[i];
        if (!id) throw new Error('Expected uploaded id');
        await db
          .update(mediaFiles)
          .set({ createdAt: new Date(baseTime + i * 1000) })
          .where(eq(mediaFiles.id, id));
      }

      // Insert a non-available record to confirm default filter excludes it.
      const [failedRow] = await db
        .insert(mediaFiles)
        .values({
          businessId: business.id,
          uploadedByUserId: owner.user.id,
          originalFilename: 'failed.png',
          storageKey: `tenants/${business.id}/${randomUUID()}.png`,
          mimeType: 'image/png',
          fileSizeBytes: VALID_PNG.length,
          checksumSha256: sha256Hex(VALID_PNG),
          status: 'failed',
        })
        .returning();
      expect(failedRow).toBeDefined();

      const page1 = await request(app)
        .get(basePath)
        .set(owner.headers)
        .query({ limit: 2, offset: 0 })
        .expect(200);

      expect(page1.body.success).toBe(true);
      expect(page1.body.error).toBeNull();
      expect(page1.body.meta).toEqual({ total: 3, limit: 2, offset: 0 });
      expect(page1.body.data).toHaveLength(2);
      expect(page1.body.data.map((m: { id: string }) => m.id)).toEqual([
        uploadedIds[2],
        uploadedIds[1],
      ]);
      for (const item of page1.body.data) {
        expect(item).not.toHaveProperty('storageKey');
        expect(item.status).toBe('available');
      }

      const page2 = await request(app)
        .get(basePath)
        .set(owner.headers)
        .query({ limit: 2, offset: 2 })
        .expect(200);

      expect(page2.body.meta).toEqual({ total: 3, limit: 2, offset: 2 });
      expect(page2.body.data.map((m: { id: string }) => m.id)).toEqual([uploadedIds[0]]);

      const failedOnly = await request(app)
        .get(basePath)
        .set(owner.headers)
        .query({ status: 'failed' })
        .expect(200);

      expect(failedOnly.body.meta).toEqual({ total: 1, limit: 20, offset: 0 });
      expect(failedOnly.body.data).toHaveLength(1);
      expect(failedOnly.body.data[0].id).toBe(failedRow?.id);
      expect(failedOnly.body.data[0]).not.toHaveProperty('storageKey');

      // Invalid pagination/status query params return 400.
      for (const badQuery of [
        { limit: 0 },
        { limit: 51 },
        { offset: -1 },
        { offset: 10_001 },
        { status: 'archived' },
      ]) {
        await request(app).get(basePath).set(owner.headers).query(badQuery).expect(400);
      }
    });

    it('inspects a single media asset by ID and deletes it cleanly (subsequent GET/DELETE return 404)', async () => {
      const { owner, basePath } = await createTenantFixture();

      const created = await request(app)
        .post(basePath)
        .set(owner.headers)
        .attach('file', VALID_PNG, { filename: 'interior.png', contentType: 'image/png' })
        .expect(201);

      const mediaId: string = created.body.data.media.id;

      const fetched = await request(app)
        .get(`${basePath}/${mediaId}`)
        .set(owner.headers)
        .expect(200);

      expect(fetched.body).toEqual({
        success: true,
        error: null,
        meta: {},
        data: {
          media: created.body.data.media,
        },
      });
      expect(fetched.body.data.media).not.toHaveProperty('storageKey');

      const removed = await request(app)
        .delete(`${basePath}/${mediaId}`)
        .set(owner.headers)
        .expect(200);

      expect(removed.body).toEqual({
        success: true,
        error: null,
        meta: {},
        data: {
          id: mediaId,
          deleted: true,
        },
      });

      await request(app).get(`${basePath}/${mediaId}`).set(owner.headers).expect(404);
      await request(app).delete(`${basePath}/${mediaId}`).set(owner.headers).expect(404);
    });
  });

  describe('2. Zero-trust upload validation & XSS/traversal attacks', () => {
    it('rejects missing file, wrong multipart field name, and empty 0-byte files with 400', async () => {
      const { owner, basePath } = await createTenantFixture();

      // Missing file (JSON body)
      await request(app).post(basePath).set(owner.headers).send({}).expect(400);

      // Missing file (multipart with non-file field only)
      await request(app).post(basePath).set(owner.headers).field('note', 'hello').expect(400);

      // Wrong multipart field name (`image` instead of `file`)
      const wrongFieldRes = await request(app)
        .post(basePath)
        .set(owner.headers)
        .attach('image', VALID_PNG, { filename: 'logo.png', contentType: 'image/png' })
        .expect(400);
      expect(wrongFieldRes.body.success).toBe(false);
      expect(wrongFieldRes.body.error.code).toBe('VALIDATION_ERROR');

      // Empty 0-byte file
      const emptyRes = await request(app)
        .post(basePath)
        .set(owner.headers)
        .attach('file', Buffer.alloc(0), { filename: 'empty.png', contentType: 'image/png' })
        .expect(400);
      expect(emptyRes.body.success).toBe(false);
      expect(emptyRes.body.error.code).toBe('VALIDATION_ERROR');

      expect(await db.select().from(mediaFiles)).toHaveLength(0);
    });

    it('rejects oversized files (> maxFileSizeBytes) with 400 (never 500)', async () => {
      const { owner, basePath } = await createTenantFixture();

      const oversized = Buffer.alloc(config.storage.maxFileSizeBytes + 1);
      VALID_PNG.copy(oversized, 0);

      const res = await request(app)
        .post(basePath)
        .set(owner.headers)
        .attach('file', oversized, { filename: 'huge.png', contentType: 'image/png' })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(await db.select().from(mediaFiles)).toHaveLength(0);
    });

    it('rejects spoofed SVG and HTML/script payloads disguised with image filenames and Content-Type', async () => {
      const { owner, basePath } = await createTenantFixture();

      const svgRes = await request(app)
        .post(basePath)
        .set(owner.headers)
        .attach('file', Buffer.from('<svg onload=alert(1)></svg>'), {
          filename: 'logo.jpg',
          contentType: 'image/jpeg',
        })
        .expect(400);
      expect(svgRes.body.success).toBe(false);
      expect(svgRes.body.error.code).toBe('VALIDATION_ERROR');

      const htmlRes = await request(app)
        .post(basePath)
        .set(owner.headers)
        .attach('file', Buffer.from('<!doctype html><html><script>alert(1)</script></html>'), {
          filename: 'photo.png',
          contentType: 'image/png',
        })
        .expect(400);
      expect(htmlRes.body.success).toBe(false);
      expect(htmlRes.body.error.code).toBe('VALIDATION_ERROR');

      expect(await db.select().from(mediaFiles)).toHaveLength(0);
    });

    it('sanitizes path-traversal filenames and uses only platform-generated immutable storage keys', async () => {
      const { business, owner, basePath } = await createTenantFixture();

      const res = await request(app)
        .post(basePath)
        .set(owner.headers)
        .attach('file', VALID_PNG, {
          filename: '../../etc/passwd.png',
          contentType: 'image/png',
        })
        .expect(201);

      const media = res.body.data.media;
      expect(media.originalFilename).toBe('passwd.png');
      expect(media.url).toContain(`/tenants/${business.id}/${media.id}.png`);
      expect(media.url).not.toContain('..');
      expect(media.url).not.toContain('passwd');
      expect(media).not.toHaveProperty('storageKey');

      const [row] = await db.select().from(mediaFiles).where(eq(mediaFiles.id, media.id));
      expect(row?.storageKey).toBe(`tenants/${business.id}/${media.id}.png`);
      expect(row?.originalFilename).toBe('passwd.png');
    });

    it('rejects invalid UUID :mediaId on GET and DELETE with 400', async () => {
      const { owner, basePath } = await createTenantFixture();

      await request(app).get(`${basePath}/not-a-uuid`).set(owner.headers).expect(400);
      await request(app).delete(`${basePath}/not-a-uuid`).set(owner.headers).expect(400);
    });
  });

  describe('3. Tenant isolation, Auth & RBAC', () => {
    it('rejects unauthenticated requests across all 4 endpoints with 401', async () => {
      const { business, basePath } = await createTenantFixture();
      const someId = randomUUID();
      const tenantHeaderOnly = { 'x-business-id': business.id };

      await request(app)
        .post(basePath)
        .set(tenantHeaderOnly)
        .attach('file', VALID_PNG, { filename: 'a.png', contentType: 'image/png' })
        .expect(401);
      await request(app).get(basePath).set(tenantHeaderOnly).expect(401);
      await request(app).get(`${basePath}/${someId}`).set(tenantHeaderOnly).expect(401);
      await request(app).delete(`${basePath}/${someId}`).set(tenantHeaderOnly).expect(401);

      // Invalid bearer token also returns 401.
      await request(app)
        .get(basePath)
        .set({ Authorization: 'Bearer invalid.jwt.token', 'x-business-id': business.id })
        .expect(401);
    });

    it('blocks cross-tenant IDOR across both same-tenant path (404) and foreign-tenant path (403)', async () => {
      const tenantA = await createTenantFixture();
      const tenantB = await createTenantFixture();

      const uploadedA = await request(app)
        .post(tenantA.basePath)
        .set(tenantA.owner.headers)
        .attach('file', VALID_PNG, { filename: 'secret-a.png', contentType: 'image/png' })
        .expect(201);
      const mediaIdA: string = uploadedA.body.data.media.id;

      // 1. Tenant B owner queries Tenant A's mediaId under Tenant B's own :businessId -> 404
      await request(app)
        .get(`${tenantB.basePath}/${mediaIdA}`)
        .set(tenantB.owner.headers)
        .expect(404);
      await request(app)
        .delete(`${tenantB.basePath}/${mediaIdA}`)
        .set(tenantB.owner.headers)
        .expect(404);

      // 2. Tenant B owner requests Tenant A's :businessId with x-business-id: businessA -> 403 (tenantMiddleware)
      const spoofedHeaderA = {
        Authorization: `Bearer ${tenantB.owner.token}`,
        'x-business-id': tenantA.business.id,
      };
      await request(app)
        .post(tenantA.basePath)
        .set(spoofedHeaderA)
        .attach('file', VALID_PNG, { filename: 'hack.png', contentType: 'image/png' })
        .expect(403);
      await request(app).get(tenantA.basePath).set(spoofedHeaderA).expect(403);
      await request(app).get(`${tenantA.basePath}/${mediaIdA}`).set(spoofedHeaderA).expect(403);
      await request(app).delete(`${tenantA.basePath}/${mediaIdA}`).set(spoofedHeaderA).expect(403);

      // 3. Tenant B owner requests Tenant A's :businessId with x-business-id: businessB -> 403 (getTenantContext mismatch)
      await request(app)
        .post(tenantA.basePath)
        .set(tenantB.owner.headers)
        .attach('file', VALID_PNG, { filename: 'hack2.png', contentType: 'image/png' })
        .expect(403);
      await request(app).get(tenantA.basePath).set(tenantB.owner.headers).expect(403);
      await request(app)
        .get(`${tenantA.basePath}/${mediaIdA}`)
        .set(tenantB.owner.headers)
        .expect(403);
      await request(app)
        .delete(`${tenantA.basePath}/${mediaIdA}`)
        .set(tenantB.owner.headers)
        .expect(403);

      // Verify Tenant A's asset is completely untouched.
      await request(app)
        .get(`${tenantA.basePath}/${mediaIdA}`)
        .set(tenantA.owner.headers)
        .expect(200);
    });

    it('enforces RBAC permissions across Low, Basic, No access, High, and Medium default system roles', async () => {
      const { business, owner, basePath } = await createTenantFixture();

      const seeded = await request(app)
        .post(basePath)
        .set(owner.headers)
        .attach('file', VALID_PNG, { filename: 'seed.png', contentType: 'image/png' })
        .expect(201);
      const seededId: string = seeded.body.data.media.id;

      // Low & Basic roles have media.read ONLY -> GET 200, POST/DELETE 403
      for (const readOnlyRole of ['Low', 'Basic'] as const) {
        const member = await createMemberWithSystemRole(business.id, readOnlyRole);

        await request(app).get(basePath).set(member.headers).expect(200);
        await request(app).get(`${basePath}/${seededId}`).set(member.headers).expect(200);
        await request(app)
          .post(basePath)
          .set(member.headers)
          .attach('file', VALID_PNG, { filename: 'denied.png', contentType: 'image/png' })
          .expect(403);
        await request(app).delete(`${basePath}/${seededId}`).set(member.headers).expect(403);
      }

      // No access role -> 403 on all 4 endpoints
      const noAccess = await createMemberWithSystemRole(business.id, 'No access');
      await request(app).get(basePath).set(noAccess.headers).expect(403);
      await request(app).get(`${basePath}/${seededId}`).set(noAccess.headers).expect(403);
      await request(app)
        .post(basePath)
        .set(noAccess.headers)
        .attach('file', VALID_PNG, { filename: 'denied.png', contentType: 'image/png' })
        .expect(403);
      await request(app).delete(`${basePath}/${seededId}`).set(noAccess.headers).expect(403);

      // High & Medium roles have media.read + media.manage -> full upload, read, list, delete
      for (const manageRole of ['High', 'Medium'] as const) {
        const member = await createMemberWithSystemRole(business.id, manageRole);

        const uploaded = await request(app)
          .post(basePath)
          .set(member.headers)
          .attach('file', VALID_WEBP, {
            filename: `${manageRole.toLowerCase()}.webp`,
            contentType: 'image/webp',
          })
          .expect(201);
        const createdId: string = uploaded.body.data.media.id;

        await request(app).get(basePath).set(member.headers).expect(200);
        await request(app).get(`${basePath}/${createdId}`).set(member.headers).expect(200);
        await request(app).delete(`${basePath}/${createdId}`).set(member.headers).expect(200);
      }
    });
  });

  describe('4. Atomic ON DELETE RESTRICT referential integrity against real Postgres', () => {
    it('returns 409 Conflict when media is referenced in business_media and allows deletion after detaching', async () => {
      const { business, owner, basePath } = await createTenantFixture();

      const uploaded = await request(app)
        .post(basePath)
        .set(owner.headers)
        .attach('file', VALID_PNG, { filename: 'brand-logo.png', contentType: 'image/png' })
        .expect(201);
      const mediaId: string = uploaded.body.data.media.id;

      // Attach as business logo via real Postgres FK (ON DELETE RESTRICT).
      await db.insert(businessMedia).values({
        businessId: business.id,
        mediaFileId: mediaId,
        purpose: 'logo',
      });

      const conflictRes = await request(app)
        .delete(`${basePath}/${mediaId}`)
        .set(owner.headers)
        .expect(409);

      expect(conflictRes.body.success).toBe(false);
      expect(conflictRes.body.error.code).toBe('CONFLICT');

      // Asset must remain intact and readable.
      await request(app).get(`${basePath}/${mediaId}`).set(owner.headers).expect(200);

      // Detach from business_media and retry DELETE -> 200.
      await db
        .delete(businessMedia)
        .where(
          and(eq(businessMedia.businessId, business.id), eq(businessMedia.mediaFileId, mediaId)),
        );

      const deletedRes = await request(app)
        .delete(`${basePath}/${mediaId}`)
        .set(owner.headers)
        .expect(200);
      expect(deletedRes.body.data).toEqual({ id: mediaId, deleted: true });

      await request(app).get(`${basePath}/${mediaId}`).set(owner.headers).expect(404);
    });

    it('returns 409 Conflict when media is referenced in branch_media and allows deletion after detaching', async () => {
      const { business, owner, basePath } = await createTenantFixture();
      const branch = await createTestBranch(db, { businessId: business.id });

      const uploaded = await request(app)
        .post(basePath)
        .set(owner.headers)
        .attach('file', VALID_JPEG, { filename: 'venue-cover.jpg', contentType: 'image/jpeg' })
        .expect(201);
      const mediaId: string = uploaded.body.data.media.id;

      await db.insert(branchMedia).values({
        businessId: business.id,
        branchId: branch.id,
        mediaFileId: mediaId,
        purpose: 'cover_image',
        sortOrder: 0,
        isPrimary: true,
      });

      await request(app).delete(`${basePath}/${mediaId}`).set(owner.headers).expect(409);
      await request(app).get(`${basePath}/${mediaId}`).set(owner.headers).expect(200);

      await db
        .delete(branchMedia)
        .where(and(eq(branchMedia.branchId, branch.id), eq(branchMedia.mediaFileId, mediaId)));

      await request(app).delete(`${basePath}/${mediaId}`).set(owner.headers).expect(200);
    });
  });

  describe('5. Security boundary & middleware checks', () => {
    it('does NOT mount /uploads static serving in NODE_ENV=test', async () => {
      expect(config.app.environment).toBe('test');
      const res = await request(app).get('/uploads/tenants/test/sample.png').expect(404);
      expect(res.body.success).toBe(false);
    });

    it('attaches standard rate-limit headers on POST upload and decrements remaining quota', async () => {
      const { owner, basePath } = await createTenantFixture();

      const first = await request(app)
        .post(basePath)
        .set(owner.headers)
        .attach('file', VALID_PNG, { filename: 'rl-1.png', contentType: 'image/png' })
        .expect(201);

      expect(first.headers['ratelimit-limit']).toBe('30');
      const firstRemaining = Number(first.headers['ratelimit-remaining']);
      expect(Number.isInteger(firstRemaining)).toBe(true);
      expect(firstRemaining).toBe(29);

      const second = await request(app)
        .post(basePath)
        .set(owner.headers)
        .attach('file', VALID_PNG, { filename: 'rl-2.png', contentType: 'image/png' })
        .expect(201);

      expect(second.headers['ratelimit-limit']).toBe('30');
      expect(Number(second.headers['ratelimit-remaining'])).toBe(28);
    });
  });
});
