import { randomUUID } from 'node:crypto';
import { config } from '@salon/config';
import {
  appointmentStatusHistory,
  appointments,
  branches,
  businessCustomers,
  businesses,
  businessMembers,
  businessRolePermissions,
  db,
  permissions,
  reviewResponses,
  reviews,
  staffBranchAssignments,
} from '@salon/database';
import {
  createTestBranch,
  createTestBusiness,
  createTestBusinessMember,
  createTestCustomer,
  createTestRole,
  createTestStaffMember,
  createTestUser,
  generateTestJwtToken,
  truncateAllTables,
} from '@salon/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { beforeEach, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

const app = createApp();
const path = '/api/v1/reviews';
beforeEach(async () => {
  await truncateAllTables(db);
});

async function fixture() {
  const user = await createTestUser(db);
  const token = generateTestJwtToken(
    { userId: user.id, email: user.primaryEmail },
    config.secret.jwt,
  );
  const businessId = (await createTestBusiness(db)).id;
  const branchId = (await createTestBranch(db, { businessId })).id;
  const customer = await createTestCustomer(db, businessId, { userId: user.id });
  async function visit(
    overrides: Partial<typeof appointments.$inferInsert> = {},
    completedAt = new Date(Date.now() - 60000),
  ) {
    const [row] = await db
      .insert(appointments)
      .values({
        businessId,
        branchId,
        businessCustomerId: customer.id,
        status: 'completed',
        bookingChannel: 'marketplace',
        scheduledStartAt: new Date(Date.now() - 7200000),
        scheduledEndAt: new Date(Date.now() - 3600000),
        ...overrides,
      })
      .returning();
    if (!row) throw new Error('Missing appointment');
    if (row.status === 'completed')
      await db.insert(appointmentStatusHistory).values({
        appointmentId: row.id,
        businessId,
        toStatus: 'completed',
        createdAt: completedAt,
      });
    return row.id;
  }
  function submit(appointmentId: string, extra: Record<string, unknown> = {}) {
    return request(app)
      .post(path)
      .set('Authorization', `Bearer ${token}`)
      .send({ businessId, appointmentId, rating: 5, ...extra });
  }
  return { user, token, businessId, branchId, customer, visit, submit };
}

it('attributes every channel to the visited branch and returns only customer fields', async () => {
  const { visit, submit, businessId, branchId, customer } = await fixture();
  for (const bookingChannel of ['marketplace', 'business_dashboard', 'walk_in'] as const) {
    const appointmentId = await visit({ bookingChannel });
    const rating = bookingChannel === 'marketplace' ? 1 : 5;
    const result = await submit(appointmentId, {
      rating,
      title: '  ',
      comment: ' Good ',
      isAnonymous: true,
    }).expect(201);
    expect(result.body).toEqual({
      success: true,
      error: null,
      meta: {},
      data: {
        review: {
          id: expect.any(String),
          businessId,
          branchId,
          appointmentId,
          rating,
          title: null,
          comment: 'Good',
          isAnonymous: true,
          createdAt: expect.any(String),
        },
      },
    });
    await submit(appointmentId).expect(409);
  }
  const rows = await db.select().from(reviews);
  expect(rows).toHaveLength(3);
  for (const row of rows)
    expect(row).toMatchObject({
      businessId,
      branchId,
      businessCustomerId: customer.id,
      isHidden: false,
      moderatedAt: null,
    });
});

it('allows one concurrent insert', async () => {
  const { visit, submit } = await fixture();
  const id = await visit();
  const results = await Promise.all([submit(id), submit(id)]);
  expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
  expect(await db.select().from(reviews)).toHaveLength(1);
});

it('validates authentication, content and server-owned fields', async () => {
  await request(app).post(path).send({}).expect(401);
  await request(app).post(path).set('Authorization', 'Bearer broken').send({}).expect(401);
  const { visit, submit } = await fixture();
  const id = await visit();
  for (const invalid of [
    { rating: 0 },
    { rating: 6 },
    { rating: 4.5 },
    { rating: '5' },
    { businessId: 'bad' },
    { appointmentId: 'bad' },
    { title: 'x'.repeat(121) },
    { comment: 'x'.repeat(2001) },
    { branchId: randomUUID() },
    { isHidden: true },
  ]) {
    await submit(id, invalid).expect(400);
  }
  expect(await db.select().from(reviews)).toHaveLength(0);
});

it('conceals unavailable visits before disclosing their status', async () => {
  const { visit, submit, businessId } = await fixture();
  const missing = await submit(randomUUID()).expect(404);
  const other = await createTestUser(db, { primaryPhone: '+14155552675' });
  const unavailable = [await visit({ businessCustomerId: null, bookingChannel: 'walk_in' })];
  for (const overrides of [
    { userId: null },
    { userId: other.id },
    { userId: null, status: 'blocked' },
    { userId: null, status: 'archived' },
  ] as const) {
    const customer = await createTestCustomer(db, businessId, { ...overrides, phoneNumber: null });
    unavailable.push(
      await visit({
        businessCustomerId: customer.id,
        status: 'pending',
        bookingChannel: 'walk_in',
      }),
    );
  }
  for (const id of unavailable) {
    const result = await submit(id).expect(404);
    expect(result.body.error).toEqual(missing.body.error);
  }
  await submit(await visit(), { businessId: (await createTestBusiness(db)).id }).expect(404);
  expect(await db.select().from(reviews)).toHaveLength(0);
});

it.each(['blocked', 'archived'] as const)('rejects a linked %s profile', async (status) => {
  const { user, submit, visit, customer } = await fixture();
  await db.update(businessCustomers).set({ status }).where(eq(businessCustomers.id, customer.id));
  expect(customer.userId).toBe(user.id);
  await submit(await visit()).expect(404);
  expect(await db.select().from(reviews)).toHaveLength(0);
});

it('checks completion and expiry before active membership', async () => {
  const { visit, submit, user, businessId } = await fixture();
  const role = await createTestRole(db, { businessId });
  await db
    .insert(businessMembers)
    .values({ businessId, roleId: role.id, userId: user.id, status: 'active' });
  for (const status of [
    'pending',
    'confirmed',
    'checked_in',
    'in_progress',
    'cancelled',
    'no_show',
  ] as const) {
    await submit(
      await visit({ status, cancelledAt: status === 'cancelled' ? new Date() : null }),
    ).expect(409);
  }
  await submit(await visit({}, new Date(Date.now() - 31 * 86400000))).expect(409);
  await submit(await visit()).expect(403);
  expect(await db.select().from(reviews)).toHaveLength(0);
});

function feed(businessId: string, branchId: string) {
  return `/api/v1/marketplace/public/businesses/${businessId}/branches/${branchId}/reviews`;
}

it('pages visible reviews deterministically and aggregates each published branch separately', async () => {
  const { businessId, branchId, visit, submit } = await fixture();
  const sibling = await createTestBranch(db, { businessId });
  const [business] = await db
    .update(businesses)
    .set({ isPublished: true })
    .where(eq(businesses.id, businessId))
    .returning();
  await db.update(branches).set({ isPublished: true }).where(eq(branches.businessId, businessId));
  const createdAt = new Date('2026-01-01T00:00:00Z');
  const ids: string[] = [];
  for (const rating of [4, 5, 1]) {
    const response = await submit(await visit(), {
      rating,
      isAnonymous: true,
      title: 'Experience',
      comment: 'Feedback',
    }).expect(201);
    const id = response.body.data.review.id;
    await db
      .update(reviews)
      .set({ createdAt, isHidden: rating === 1 })
      .where(eq(reviews.id, id));
    if (rating !== 1) ids.push(id);
  }
  ids.sort().reverse();
  const url = feed(businessId, branchId);
  for (const offset of [0, 1]) {
    const { body } = await request(app).get(url).query({ limit: 1, offset }).expect(200);
    expect(body.meta).toEqual({ limit: 1, offset, hasMore: offset === 0 });
    expect(body.data).toEqual([
      {
        id: ids[offset],
        authorName: null,
        rating: expect.any(Number),
        title: 'Experience',
        comment: 'Feedback',
        isAnonymous: true,
        createdAt: createdAt.toISOString(),
      },
    ]);
  }
  const siblingFeed = await request(app).get(feed(businessId, sibling.id)).expect(200);
  expect(siblingFeed.body.data).toEqual([]);
  const marketplace = '/api/v1/marketplace';
  const profile = await request(app).get(`${marketplace}/businesses/${business?.slug}`).expect(200);
  const directory = await request(app).get(`${marketplace}/businesses`).expect(200);
  const search = await request(app).get(`${marketplace}/search`).expect(200);
  for (const [list, key] of [
    [profile.body.data.branches, 'id'],
    [directory.body.data[0].branches, 'id'],
    [search.body.data, 'branchId'],
  ] as const) {
    expect(list).toHaveLength(2);
    expect(list).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ [key]: branchId, reviewCount: 2, averageRating: 4.5 }),
        expect.objectContaining({ [key]: sibling.id, reviewCount: 0, averageRating: null }),
      ]),
    );
  }
  await db.update(reviews).set({ isHidden: true }).where(eq(reviews.branchId, branchId));
  expect((await request(app).get(url).expect(200)).body.data).toEqual([]);
  const hidden = await request(app).get(`${marketplace}/search`).expect(200);
  for (const item of hidden.body.data)
    expect(item).toMatchObject({ reviewCount: 0, averageRating: null });
});

it('rejects unavailable branches and invalid pagination on direct review links', async () => {
  const { businessId, branchId, visit, submit } = await fixture();
  await submit(await visit()).expect(201);
  const url = feed(businessId, branchId);
  await request(app).get(url).expect(404);
  await db.update(businesses).set({ isPublished: true }).where(eq(businesses.id, businessId));
  await request(app).get(url).expect(404);
  await db.update(branches).set({ isPublished: true }).where(eq(branches.id, branchId));
  await request(app).get(url).expect(200);
  for (const query of [
    { limit: 51 },
    { limit: 0 },
    { offset: -1 },
    { offset: 10001 },
    { isHidden: true },
  ]) {
    await request(app).get(url).query(query).expect(400);
  }
  await request(app).get(feed(businessId, 'invalid')).expect(400);
  await request(app)
    .get(feed((await createTestBusiness(db)).id, branchId))
    .expect(404);
  await db.update(businesses).set({ isPublished: false }).where(eq(businesses.id, businessId));
  await request(app).get(url).expect(404);
});

it('rounds branch averageRating to 2 decimal places across marketplace endpoints', async () => {
  const { businessId, branchId, visit, submit } = await fixture();
  const [business] = await db
    .update(businesses)
    .set({ isPublished: true })
    .where(eq(businesses.id, businessId))
    .returning();
  await db.update(branches).set({ isPublished: true }).where(eq(branches.id, branchId));

  for (const rating of [5, 5, 4]) {
    await submit(await visit(), { rating, isAnonymous: true }).expect(201);
  }

  const marketplace = '/api/v1/marketplace';
  const profile = await request(app).get(`${marketplace}/businesses/${business?.slug}`).expect(200);
  const directory = await request(app).get(`${marketplace}/businesses`).expect(200);
  const search = await request(app).get(`${marketplace}/search`).expect(200);
  expect(profile.body.data.branches[0]).toMatchObject({ reviewCount: 3, averageRating: 4.67 });
  expect(directory.body.data[0].branches[0]).toMatchObject({
    reviewCount: 3,
    averageRating: 4.67,
  });
  expect(search.body.data[0]).toMatchObject({ reviewCount: 3, averageRating: 4.67 });
});

it('formats allow-listed authorName safely and hides identity for anonymous reviews', async () => {
  const { businessId, branchId, visit, submit, customer } = await fixture();
  await db.update(businesses).set({ isPublished: true }).where(eq(businesses.id, businessId));
  await db.update(branches).set({ isPublished: true }).where(eq(branches.id, branchId));
  await db
    .update(businessCustomers)
    .set({
      firstName: '  Jane  ',
      lastName: '  Doe  ',
      email: 'jane.doe@example.com',
      phoneNumber: '+14155550199',
    })
    .where(eq(businessCustomers.id, customer.id));

  const secondUser = await createTestUser(db, { primaryPhone: '+14155550198' });
  const secondToken = generateTestJwtToken(
    { userId: secondUser.id, email: secondUser.primaryEmail },
    config.secret.jwt,
  );
  const singleNameCustomer = await createTestCustomer(db, businessId, {
    userId: secondUser.id,
    firstName: 'Madonna',
    lastName: null,
    phoneNumber: null,
  });

  const namedId = (await submit(await visit(), { isAnonymous: false }).expect(201)).body.data.review
    .id;
  const anonId = (await submit(await visit(), { isAnonymous: true }).expect(201)).body.data.review
    .id;
  const singleVisitId = await visit({ businessCustomerId: singleNameCustomer.id });
  const singleNameId = (
    await request(app)
      .post(path)
      .set('Authorization', `Bearer ${secondToken}`)
      .send({ businessId, appointmentId: singleVisitId, rating: 5, isAnonymous: false })
      .expect(201)
  ).body.data.review.id;

  const ownerUser = await createTestUser(db, { primaryPhone: '+14155550197' });
  const ownerRole = await createTestRole(db, { businessId, name: 'Owner', isSystem: true });
  await createTestBusinessMember(db, {
    businessId,
    userId: ownerUser.id,
    roleId: ownerRole.id,
  });
  const ownerToken = generateTestJwtToken(
    { userId: ownerUser.id, email: ownerUser.primaryEmail },
    config.secret.jwt,
  );

  const publicFeed = await request(app).get(feed(businessId, branchId)).expect(200);
  const inboxRes = await request(app)
    .get(`/api/v1/businesses/${businessId}/reviews`)
    .set({ Authorization: `Bearer ${ownerToken}`, 'x-business-id': businessId })
    .expect(200);

  for (const list of [publicFeed.body.data, inboxRes.body.data] as Array<
    Array<Record<string, unknown>>
  >) {
    const byId = new Map(list.map((item) => [item.id, item]));
    expect(byId.get(namedId)?.authorName).toBe('Jane D.');
    expect(byId.get(singleNameId)?.authorName).toBe('Madonna');
    expect(byId.get(anonId)?.authorName).toBeNull();
    for (const item of list) {
      expect(item).not.toHaveProperty('businessCustomerId');
      expect(item).not.toHaveProperty('email');
      expect(item).not.toHaveProperty('phoneNumber');
    }
  }
});

async function replyFixture() {
  const context = await fixture();
  const { businessId, branchId, visit, submit } = context;
  await db.update(businesses).set({ isPublished: true }).where(eq(businesses.id, businessId));
  await db.update(branches).set({ isPublished: true }).where(eq(branches.id, branchId));
  const reviewId = (await submit(await visit(), { isAnonymous: true }).expect(201)).body.data.review
    .id;
  const inbox = `/api/v1/businesses/${businessId}/reviews`;
  const replies = `${inbox}/${reviewId}/responses`;
  const account = `/api/v1/reviews/${reviewId}/response?businessId=${businessId}`;
  async function staff(owner: boolean, options: { roleName?: string; primaryPhone?: string } = {}) {
    const user = await createTestUser(db, {
      primaryPhone: options.primaryPhone ?? (owner ? '+14155552677' : '+14155552678'),
    });
    const role = await createTestRole(db, {
      businessId,
      name: options.roleName ?? (owner ? 'Owner' : 'Reception'),
      isSystem: owner,
    });
    const member = await createTestBusinessMember(db, {
      businessId,
      userId: user.id,
      roleId: role.id,
    });
    const token = generateTestJwtToken(
      { userId: user.id, email: user.primaryEmail },
      config.secret.jwt,
    );
    const headers = { Authorization: `Bearer ${token}`, 'x-business-id': businessId };
    const scoped = { ...headers, 'x-branch-id': branchId };
    return { role, member, headers, scoped };
  }
  return { ...context, reviewId, inbox, replies, account, staff, owner: await staff(true) };
}

const reply = { visibility: 'public', responderType: 'business', body: 'Thanks for visiting.' };

it('serializes concurrent replies, protects edits and preserves the review on deletion', async () => {
  const { businessId, branchId, owner, inbox, replies, reviewId } = await replyFixture();
  const other = await createTestBranch(db, { businessId });
  const wrong = { ...owner.headers, 'x-branch-id': other.id };
  await request(app).post(replies).send(reply).expect(401);
  await request(app).post(replies).set(owner.headers).send(reply).expect(400);
  await request(app).post(replies).set(wrong).send(reply).expect(404);
  for (const extra of [
    { businessMemberId: randomUUID() },
    { body: '  ' },
    { isHidden: true },
    { visibility: 'invalid' },
    { body: 'x'.repeat(2001) },
  ]) {
    await request(app)
      .post(replies)
      .set(owner.scoped)
      .send({ ...reply, ...extra })
      .expect(400);
  }
  const results = await Promise.all(
    [1, 2].map(() => request(app).post(replies).set(owner.scoped).send(reply)),
  );
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  const response = results.find((r) => r.status === 201)?.body.data.response;
  expect(await db.select().from(reviewResponses)).toEqual([
    expect.objectContaining({ reviewId, businessMemberId: owner.member.id }),
  ]);
  const url = `${replies}/${response.id}`;
  const edit = { body: 'Updated', expectedUpdatedAt: response.updatedAt };
  await request(app).patch(url).set(wrong).send(edit).expect(404);
  await request(app).delete(url).set(wrong).expect(404);
  const edits = await Promise.all(
    ['A', 'B'].map((body) =>
      request(app)
        .patch(url)
        .set(owner.scoped)
        .send({ ...edit, body }),
    ),
  );
  expect(edits.map((r) => r.status).sort()).toEqual([200, 409]);
  const updated = edits.find((r) => r.status === 200)?.body.data.response;
  expect(updated.updatedAt).not.toBe(response.updatedAt);
  const publicFeed = await request(app).get(feed(businessId, branchId)).expect(200);
  expect(publicFeed.body.data[0].response).toEqual(updated);
  expect(updated).not.toHaveProperty('businessMemberId');
  const all = await request(app).get(inbox).set(owner.headers).expect(200);
  expect(all.body.data[0].response).toEqual(updated);
  expect((await request(app).get(inbox).set(wrong).expect(200)).body.data).toEqual([]);
  const queryFiltered = await request(app)
    .get(inbox)
    .query({ branchId })
    .set(owner.headers)
    .expect(200);
  expect(queryFiltered.body.data).toHaveLength(1);
  expect(queryFiltered.body.data[0].branchId).toBe(branchId);
  expect(
    (await request(app).get(inbox).query({ branchId: other.id }).set(owner.headers).expect(200))
      .body.data,
  ).toEqual([]);
  await request(app).delete(url).set(owner.scoped).expect(200);
  await request(app).delete(url).set(owner.scoped).expect(404);
  expect(await db.select().from(reviewResponses)).toHaveLength(0);
  expect(await db.select().from(reviews)).toHaveLength(1);
});

it('keeps private replies with the original author across moderation and CRM changes', async () => {
  const { businessId, branchId, owner, account, replies, token, customer, reviewId } =
    await replyFixture();
  const created = await request(app).post(replies).set(owner.scoped).send(reply).expect(201);
  const { id, updatedAt } = created.body.data.response;
  const changed = await request(app)
    .patch(`${replies}/${id}`)
    .set(owner.scoped)
    .send({ expectedUpdatedAt: updatedAt, body: 'Private message', visibility: 'private' })
    .expect(200);
  const publicFeed = await request(app).get(feed(businessId, branchId)).expect(200);
  expect(publicFeed.body.data[0]).not.toHaveProperty('response');
  await request(app).get(account).expect(401);
  const mine = () => request(app).get(account).set('Authorization', `Bearer ${token}`);
  expect((await mine().expect(200)).body.data.reviewHidden).toBe(false);
  await db.update(reviews).set({ isHidden: true }).where(eq(reviews.id, reviewId));
  await db
    .update(businessCustomers)
    .set({ userId: owner.member.userId })
    .where(eq(businessCustomers.id, customer.id));
  await request(app).get(account).set(owner.headers).expect(404);
  expect((await mine().expect(200)).body.data).toEqual({
    reviewHidden: true,
    response: changed.body.data.response,
  });
  expect((await request(app).get(feed(businessId, branchId)).expect(200)).body.data).toEqual([]);
});

it('enforces assigned branch, independent permissions and symmetric team-member ownership', async () => {
  const { businessId, branchId, owner, inbox, replies, staff } = await replyFixture();
  const actor = await staff(false);
  const profile = await createTestStaffMember(db, {
    businessId,
    businessMemberId: actor.member.id,
    displayName: 'Sam',
  });
  async function grant(roleId: string, code: string) {
    const [permission] = await db.select().from(permissions).where(eq(permissions.code, code));
    if (!permission) throw new Error('Missing permission');
    await db.insert(businessRolePermissions).values({ roleId, permissionId: permission.id });
  }
  await request(app).get(inbox).set(actor.scoped).expect(403);
  await grant(actor.role.id, 'review.read');
  await request(app).get(inbox).set(actor.headers).expect(400);
  await db
    .insert(staffBranchAssignments)
    .values({ businessId, branchId, staffMemberId: profile.id });
  await request(app).get(inbox).set(actor.scoped).expect(200);
  await request(app).post(replies).set(actor.scoped).send(reply).expect(403);
  await grant(actor.role.id, 'review.respond');
  const sibling = await createTestBranch(db, { businessId });
  await request(app)
    .post(replies)
    .set({ ...actor.headers, 'x-branch-id': sibling.id })
    .send(reply)
    .expect(403);
  await request(app)
    .post(replies.replace(businessId, randomUUID()))
    .set(actor.scoped)
    .send(reply)
    .expect(403);
  const result = await request(app)
    .post(replies)
    .set(actor.scoped)
    .send({ ...reply, responderType: 'team_member' })
    .expect(201);
  const response = result.body.data.response;
  expect(response).toMatchObject({ responderName: 'Sam', responderType: 'team_member' });

  // A second non-owner staff member with review.respond cannot edit OR delete Sam's team_member reply.
  const peer = await staff(false, { roleName: 'Lead Stylist', primaryPhone: '+14155552679' });
  const peerProfile = await createTestStaffMember(db, {
    businessId,
    businessMemberId: peer.member.id,
    displayName: 'Alex',
  });
  await db
    .insert(staffBranchAssignments)
    .values({ businessId, branchId, staffMemberId: peerProfile.id });
  await grant(peer.role.id, 'review.respond');
  await request(app)
    .patch(`${replies}/${response.id}`)
    .set(peer.scoped)
    .send({ expectedUpdatedAt: response.updatedAt, body: 'Hijacked' })
    .expect(403);
  await request(app).delete(`${replies}/${response.id}`).set(peer.scoped).expect(403);

  // The salon Owner CAN edit and delete Sam's team_member reply.
  const ownerEdited = await request(app)
    .patch(`${replies}/${response.id}`)
    .set(owner.scoped)
    .send({ expectedUpdatedAt: response.updatedAt, body: 'Owner moderated' })
    .expect(200);
  expect(ownerEdited.body.data.response.body).toBe('Owner moderated');
  await request(app).delete(`${replies}/${response.id}`).set(owner.scoped).expect(200);
});

it('allows review.respond-only roles to mutate responses without review.read', async () => {
  const { businessId, branchId, inbox, replies, staff } = await replyFixture();
  const responder = await staff(false, {
    roleName: 'Responder Only',
    primaryPhone: '+14155552680',
  });
  const profile = await createTestStaffMember(db, {
    businessId,
    businessMemberId: responder.member.id,
    displayName: 'Jordan',
  });
  await db
    .insert(staffBranchAssignments)
    .values({ businessId, branchId, staffMemberId: profile.id });
  const [respondPerm] = await db
    .select()
    .from(permissions)
    .where(eq(permissions.code, 'review.respond'));
  if (!respondPerm) throw new Error('Missing review.respond permission');
  await db
    .insert(businessRolePermissions)
    .values({ roleId: responder.role.id, permissionId: respondPerm.id });

  await request(app).get(inbox).set(responder.scoped).expect(403);
  const created = await request(app).post(replies).set(responder.scoped).send(reply).expect(201);
  const createdReply = created.body.data.response;
  await request(app)
    .patch(`${replies}/${createdReply.id}`)
    .set(responder.scoped)
    .send({ expectedUpdatedAt: createdReply.updatedAt, body: 'Updated by responder-only' })
    .expect(200);
  await request(app).delete(`${replies}/${createdReply.id}`).set(responder.scoped).expect(200);
});

it('hides private replies from review.read-only staff while showing them to review.respond and Owner', async () => {
  const { businessId, branchId, owner, inbox, replies, staff } = await replyFixture();
  const reader = await staff(false, { roleName: 'Read Only', primaryPhone: '+14155552681' });
  const profile = await createTestStaffMember(db, {
    businessId,
    businessMemberId: reader.member.id,
    displayName: 'Casey',
  });
  await db
    .insert(staffBranchAssignments)
    .values({ businessId, branchId, staffMemberId: profile.id });
  async function grant(code: string) {
    const [perm] = await db.select().from(permissions).where(eq(permissions.code, code));
    if (!perm) throw new Error(`Missing permission ${code}`);
    await db
      .insert(businessRolePermissions)
      .values({ roleId: reader.role.id, permissionId: perm.id });
  }
  await grant('review.read');

  // Public reply is visible to review.read-only staff.
  const created = await request(app).post(replies).set(owner.scoped).send(reply).expect(201);
  const publicReply = created.body.data.response;
  const readerPublic = await request(app).get(inbox).set(reader.scoped).expect(200);
  expect(readerPublic.body.data[0].response).toEqual(publicReply);

  // Switch reply to private -> hidden from review.read-only staff, visible to Owner.
  const privateEdited = await request(app)
    .patch(`${replies}/${publicReply.id}`)
    .set(owner.scoped)
    .send({ expectedUpdatedAt: publicReply.updatedAt, visibility: 'private', body: 'Private note' })
    .expect(200);
  const privateReply = privateEdited.body.data.response;

  const readerPrivate = await request(app).get(inbox).set(reader.scoped).expect(200);
  expect(readerPrivate.body.data[0].response).toBeNull();

  const ownerInbox = await request(app).get(inbox).set(owner.headers).expect(200);
  expect(ownerInbox.body.data[0].response).toEqual(privateReply);

  // Once granted review.respond, the staff member can see the private reply.
  await grant('review.respond');
  const upgradedInbox = await request(app).get(inbox).set(reader.scoped).expect(200);
  expect(upgradedInbox.body.data[0].response).toEqual(privateReply);
});
