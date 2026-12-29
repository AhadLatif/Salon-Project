import { config } from '@salon/config';
import {
  branches,
  businessMembers,
  businessRolePermissions,
  db,
  permissions,
  staffBranchAssignments,
} from '@salon/database';
import { GeoapifyAdapter } from '@salon/geocoding';
import { ServiceUnavailableError } from '@salon/shared';
import {
  createTestBusinessMember,
  createTestRole,
  createTestStaffMember,
  createTestUser,
  generateTestJwtToken,
  truncateAllTables,
} from '@salon/testing';
import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';

describe('Branch Routes Integration Tests', () => {
  const app = createApp();
  let accessToken: string;
  let businessId: string;

  beforeEach(async () => {
    await truncateAllTables(db);

    // 1. Register a user and get tokens
    const registerResponse = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Alice',
      lastName: 'Owner',
      email: 'alice.owner@example.com',
      password: 'SecurePassword123!',
    });
    accessToken = registerResponse.body.data.tokens.accessToken;

    // 2. Create a business (Alice becomes the Owner)
    const businessResponse = await request(app)
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Alice Salon',
        slug: 'alice-salon',
        email: 'alice.business@example.com',
        phoneNumber: '+1234567890',
        countryCode: 'US',
        timezone: 'America/New_York',
        currency: 'USD',
      });

    businessId = businessResponse.body.data.business.id;
  });

  describe('address suggestions', () => {
    const input = { query: 'MM Alam', countryCode: 'pk', city: 'Lahore' };
    function lookup(id = businessId) {
      return request(app)
        .get(`/api/v1/businesses/${id}/branches/address-suggestions`)
        .set('Authorization', `Bearer ${accessToken}`)
        .set('x-business-id', businessId);
    }
    afterEach(() => {
      vi.restoreAllMocks();
    });
    it('rejects anonymous, mismatched tenant, invalid and unauthorized requests before lookup', async () => {
      const search = vi.spyOn(GeoapifyAdapter.prototype, 'suggestAddresses').mockResolvedValue([]);
      await request(app)
        .get(`/api/v1/businesses/${businessId}/branches/address-suggestions`)
        .query(input)
        .expect(401);
      await lookup(crypto.randomUUID()).query(input).expect(403);
      await lookup()
        .query({ ...input, query: ' A ' })
        .expect(400);
      await lookup()
        .query({ ...input, countryCode: 'PK|rect' })
        .expect(400);
      const role = await createTestRole(db, { businessId });
      await db
        .update(businessMembers)
        .set({ roleId: role.id })
        .where(eq(businessMembers.businessId, businessId));
      await lookup().query(input).expect(403);
      expect(search).not.toHaveBeenCalled();
    });
    it.each([
      'branch.create',
      'branch.update',
    ])('allows %s alone and preserves the standard response', async (code) => {
      const role = await createTestRole(db, { businessId });
      const [permission] = await db.select().from(permissions).where(eq(permissions.code, code));
      if (!permission) throw new Error('Missing branch permission fixture');
      await db
        .insert(businessRolePermissions)
        .values({ roleId: role.id, permissionId: permission.id });
      await db
        .update(businessMembers)
        .set({ roleId: role.id })
        .where(eq(businessMembers.businessId, businessId));
      const item = {
        label: 'MM Alam Road, Lahore',
        addressLine1: 'MM Alam Road',
        city: 'Lahore',
        state: 'Punjab',
        postalCode: null,
        point: { latitude: 31.52, longitude: 74.36 },
      };
      const search = vi
        .spyOn(GeoapifyAdapter.prototype, 'suggestAddresses')
        .mockResolvedValue([item]);
      const res = await lookup().query(input).expect(200);
      expect(search).toHaveBeenCalledWith({ ...input, countryCode: 'PK' }, expect.any(AbortSignal));
      expect(res.headers['cache-control']).toContain('no-store');
      expect(res.body).toEqual({
        success: true,
        data: { suggestions: [item] },
        error: null,
        meta: {},
      });
    });
    it('cancels upstream work when the client disconnects', async () => {
      const started = Promise.withResolvers<AbortSignal>();
      const canceled = Promise.withResolvers<void>();
      vi.spyOn(GeoapifyAdapter.prototype, 'suggestAddresses').mockImplementation(
        async (_input, signal) => {
          if (!signal) throw new Error('Expected a request cancellation signal');
          signal.addEventListener('abort', () => canceled.resolve(), { once: true });
          started.resolve(signal);
          await canceled.promise;
          return [];
        },
      );

      const pending = lookup().query(input);
      // Start the HTTP request before waiting for the provider boundary.
      pending.end(() => {});
      const signal = await started.promise;
      expect(signal.aborted).toBe(false);
      pending.abort();
      await canceled.promise;
      expect(signal.aborted).toBe(true);
    });
    it('allows owner lookup, distinguishes outage from no matches, and limits calls', async () => {
      const search = vi
        .spyOn(GeoapifyAdapter.prototype, 'suggestAddresses')
        .mockResolvedValue([])
        .mockRejectedValueOnce(new ServiceUnavailableError());
      await lookup().query(input).expect(503);
      const res = await lookup().query(input).expect(200);
      expect(res.body.data.suggestions).toEqual([]);
      for (let i = 2; i < 30; i++) await lookup().query(input).expect(200);
      await lookup().query(input).expect(429);
      expect(search).toHaveBeenCalledTimes(30);
    });
  });

  it('POST /api/v1/businesses/:id/branches - should successfully create a branch with opening hours', async () => {
    const response = await request(app)
      .post(`/api/v1/businesses/${businessId}/branches`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId)
      .send({
        name: 'Downtown Branch',
        timezone: 'America/New_York',
        currency: 'USD',
        addressLine1: '123 Main St',
        city: 'New York',
        countryCode: 'US',
        openingHours: [
          {
            dayOfWeek: 1,
            isClosed: false,
            opensAt: '09:00',
            closesAt: '17:00',
          },
        ],
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.branch.name).toBe('Downtown Branch');
    expect(response.body.data.branch.openingHours.length).toBe(1);
    expect(response.body.data.branch.openingHours[0].opensAt).toBe('09:00:00'); // DB might return with seconds
  });

  it('looks up a street for an authorized device location without saving a branch', async () => {
    const path = `/api/v1/businesses/${businessId}/branches/address-from-location`;
    const point = { latitude: 31.53, longitude: 74.35 };
    const lookup = vi.spyOn(GeoapifyAdapter.prototype, 'reverseAddress').mockResolvedValue({
      label: 'MM Alam Road, Lahore',
      addressLine1: 'MM Alam Road',
      city: 'Lahore',
      countryCode: 'PK',
      postalCode: null,
      state: null,
    });
    const headers = { Authorization: `Bearer ${accessToken}`, 'x-business-id': businessId };
    try {
      await request(app).post(path).send(point).expect(401);
      await request(app)
        .post(path)
        .set(headers)
        .send({ ...point, latitude: 92 })
        .expect(400);
      expect(lookup).not.toHaveBeenCalled();
      const response = await request(app).post(path).set(headers).send(point).expect(200);
      expect(response.headers['cache-control']).toContain('no-store');
      expect(response.body.data.address).toMatchObject({
        addressLine1: 'MM Alam Road',
        countryCode: 'PK',
      });
      expect(lookup).toHaveBeenCalledExactlyOnceWith(point, expect.any(AbortSignal));
      lookup.mockResolvedValueOnce(null);
      const empty = await request(app).post(path).set(headers).send(point).expect(200);
      expect(empty.body.data.address).toBeNull();
      lookup.mockRejectedValueOnce(new ServiceUnavailableError('Location lookup unavailable'));
      await request(app).post(path).set(headers).send(point).expect(503);
      expect(await db.select().from(branches).where(eq(branches.businessId, businessId))).toEqual(
        [],
      );
    } finally {
      lookup.mockRestore();
    }
  });

  it('reloads confirmed pins, preserves them for other edits, and clears them on an unpinned move', async () => {
    const base = `/api/v1/businesses/${businessId}/branches`;
    const headers = { Authorization: `Bearer ${accessToken}`, 'x-business-id': businessId };
    const address = {
      name: 'Gulberg Branch',
      timezone: 'Asia/Karachi',
      currency: 'PKR',
      addressLine1: 'Alnoor Town Workshop, Walton Road',
      city: 'Lahore',
      countryCode: 'PK',
      openingHours: [{ dayOfWeek: 1, isClosed: true, opensAt: null, closesAt: null }],
    };
    await request(app)
      .post(base)
      .set(headers)
      .send({ ...address, latitude: '31.520500' })
      .expect(400);
    const firstPin = { latitude: '31.520501', longitude: '74.350401' };
    const created = await request(app)
      .post(base)
      .set(headers)
      .send({ ...address, latitude: '31.5205006', longitude: '74.3504006' })
      .expect(201);
    const branchId = created.body.data.branch.id;
    const path = `${base}/${branchId}`;
    const read = async () =>
      (await request(app).get(path).set(headers).expect(200)).body.data.branch;
    const storedPoint = async () =>
      (
        await db
          .select({ point: sql<string | null>`ST_AsText(${branches.location}::geometry)` })
          .from(branches)
          .where(eq(branches.id, branchId))
      )[0]?.point;

    expect(await read()).toMatchObject({ addressLine1: address.addressLine1, ...firstPin });
    await request(app).patch(path).set(headers).send({ name: 'Gulberg Salon' }).expect(200);
    await request(app)
      .patch(path)
      .set(headers)
      .send({ latitude: '31.53', longitude: null })
      .expect(400);
    expect(await read()).toMatchObject(firstPin);
    expect(await storedPoint()).toBe('POINT(74.350401 31.520501)');

    const replacementPin = { latitude: '33.707600', longitude: '73.049800' };
    await request(app)
      .patch(path)
      .set(headers)
      .send({
        addressLine1: 'Jinnah Avenue',
        city: 'Islamabad',
        ...replacementPin,
      })
      .expect(200);
    expect(await read()).toMatchObject({ city: 'Islamabad', ...replacementPin });
    expect(await storedPoint()).toBe('POINT(73.0498 33.7076)');

    await request(app)
      .patch(path)
      .set(headers)
      .send({ addressLine1: 'Nazimuddin Road' })
      .expect(200);
    expect(await read()).toMatchObject({
      addressLine1: 'Nazimuddin Road',
      latitude: null,
      longitude: null,
    });
    expect(await storedPoint()).toBeNull();
  }, 20000);

  it('POST /api/v1/businesses/:id/branches - should fail if opening hours missing', async () => {
    const response = await request(app)
      .post(`/api/v1/businesses/${businessId}/branches`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId)
      .send({
        name: 'Downtown Branch',
        timezone: 'America/New_York',
        currency: 'USD',
        addressLine1: '123 Main St',
        city: 'New York',
        countryCode: 'US',
        openingHours: [],
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('lets staff move the pin only at their assigned branch while owners can edit either branch', async () => {
    const base = `/api/v1/businesses/${businessId}/branches`;
    const createBranch = async (name: string): Promise<string> => {
      const response = await request(app)
        .post(base)
        .set('Authorization', `Bearer ${accessToken}`)
        .set('x-business-id', businessId)
        .send({
          name,
          addressLine1: name,
          city: 'Lahore',
          countryCode: 'PK',
          currency: 'PKR',
          timezone: 'Asia/Karachi',
          openingHours: [{ dayOfWeek: 1, isClosed: true, opensAt: null, closesAt: null }],
        })
        .expect(201);
      return response.body.data.branch.id;
    };
    const assignedId = await createBranch('Gulberg');
    const otherId = await createBranch('Walton Road');
    const user = await createTestUser(db);
    const role = await createTestRole(db, { businessId });
    const member = await createTestBusinessMember(db, {
      businessId,
      userId: user.id,
      roleId: role.id,
    });
    const staff = await createTestStaffMember(db, { businessId, businessMemberId: member.id });
    const [permission] = await db
      .select()
      .from(permissions)
      .where(eq(permissions.code, 'branch.update'));
    if (!permission) throw new Error('Missing branch update permission fixture');
    await db
      .insert(businessRolePermissions)
      .values({ roleId: role.id, permissionId: permission.id });
    await db.insert(staffBranchAssignments).values({
      businessId,
      branchId: assignedId,
      staffMemberId: staff.id,
    });
    const staffToken = generateTestJwtToken(
      { userId: user.id, email: user.email },
      config.secret.jwt,
    );
    const pin = { latitude: '31.520501', longitude: '74.350401' };
    const update = (branchId: string, token: string) =>
      request(app)
        .patch(`${base}/${branchId}`)
        .set('Authorization', `Bearer ${token}`)
        .set('x-business-id', businessId)
        .send(pin);

    await update(otherId, staffToken).expect(403);
    const [unchanged] = await db
      .select({ latitude: branches.latitude, longitude: branches.longitude })
      .from(branches)
      .where(eq(branches.id, otherId));
    expect(unchanged).toEqual({ latitude: null, longitude: null });
    const staffUpdate = await update(assignedId, staffToken).expect(200);
    expect(staffUpdate.body.data.branch).toMatchObject(pin);
    const ownerUpdate = await update(otherId, accessToken).expect(200);
    expect(ownerUpdate.body.data.branch).toMatchObject(pin);

    const hours = [{ dayOfWeek: 1, isClosed: false, opensAt: '09:00', closesAt: '17:00' }];
    const updateHours = (branchId: string, token: string) =>
      request(app)
        .put(`${base}/${branchId}/hours`)
        .set('Authorization', `Bearer ${token}`)
        .set('x-business-id', businessId)
        .send({ openingHours: hours });

    await updateHours(otherId, staffToken).expect(403);
    const deniedBranch = await request(app)
      .get(`${base}/${otherId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId)
      .expect(200);
    expect(deniedBranch.body.data.branch.openingHours[0]).toMatchObject({ isClosed: true });
    await updateHours(assignedId, staffToken).expect(200);
    await updateHours(otherId, accessToken).expect(200);
  });

  it('POST /api/v1/businesses/:id/branches - should deny access without x-business-id header', async () => {
    const response = await request(app)
      .post(`/api/v1/businesses/${businessId}/branches`)
      .set('Authorization', `Bearer ${accessToken}`)
      // Missing x-business-id
      .send({
        name: 'Downtown Branch',
        timezone: 'America/New_York',
        currency: 'USD',
        addressLine1: '123 Main St',
        city: 'New York',
        countryCode: 'US',
        openingHours: [{ dayOfWeek: 1, isClosed: true, opensAt: null, closesAt: null }],
      });

    expect(response.status).toBe(400); // validation error on header
    expect(response.body.error.message).toContain('Missing or invalid x-business-id');
  });
});

describe('First branch location', () => {
  it('lets a fresh owner look up an address before creating a business and reload the confirmed pin', async () => {
    await truncateAllTables(db);
    const app = createApp();
    const point = { latitude: 31.52, longitude: 74.36 };
    const suggestion = {
      label: 'MM Alam Road, Lahore',
      addressLine1: 'MM Alam Road',
      city: 'Lahore',
      state: 'Punjab',
      postalCode: null,
      point,
    };
    const provider = vi
      .spyOn(GeoapifyAdapter.prototype, 'suggestAddresses')
      .mockResolvedValue([suggestion]);
    try {
      const input = { query: 'MM Alam', city: 'Lahore', countryCode: 'PK' };
      const lookup = '/api/v1/onboarding/location/address-suggestions';
      await request(app).get(lookup).query(input).expect(401);
      expect(provider).not.toHaveBeenCalled();
      const registered = await request(app)
        .post('/api/v1/auth/register')
        .send({
          firstName: 'Onboarding',
          lastName: 'Owner',
          email: 'onboarding.owner@example.test',
          password: 'TestOwnerPassword123!',
        })
        .expect(201);
      const authorization = `Bearer ${registered.body.data.tokens.accessToken}`;
      const suggestions = await request(app)
        .get(lookup)
        .set('Authorization', authorization)
        .query(input)
        .expect(200);
      expect(suggestions.body.data.suggestions).toEqual([suggestion]);

      const created = await request(app)
        .post('/api/v1/businesses')
        .set('Authorization', authorization)
        .send({
          name: 'Onboarding Salon',
          slug: 'onboarding-salon',
          email: 'contact@onboarding.example.test',
          phoneNumber: '+923001234567',
        })
        .expect(201);
      const businessId = created.body.data.business.id;
      const path = `/api/v1/businesses/${businessId}/branches`;
      const branch = await request(app)
        .post(path)
        .set('Authorization', authorization)
        .set('x-business-id', businessId)
        .send({
          name: 'Main',
          openingHours: [{ dayOfWeek: 1, isClosed: false, opensAt: '09:00', closesAt: '18:00' }],
          addressLine1: suggestion.addressLine1,
          city: 'Lahore',
          countryCode: 'PK',
          timezone: 'Asia/Karachi',
          currency: 'PKR',
          latitude: point.latitude.toFixed(6),
          longitude: point.longitude.toFixed(6),
        })
        .expect(201);
      const branchId = branch.body.data.branch.id;
      const reloaded = await request(app)
        .get(`${path}/${branchId}`)
        .set('Authorization', authorization)
        .set('x-business-id', businessId)
        .expect(200);
      expect(reloaded.body.data.branch).toMatchObject({
        addressLine1: 'MM Alam Road',
        city: 'Lahore',
        countryCode: 'PK',
        timezone: 'Asia/Karachi',
        currency: 'PKR',
        latitude: '31.520000',
        longitude: '74.360000',
      });
      const [stored] = await db
        .select({ point: sql<string>`ST_AsText(${branches.location}::geometry)` })
        .from(branches)
        .where(eq(branches.id, branchId));
      expect(stored.point).toBe('POINT(74.36 31.52)');
    } finally {
      provider.mockRestore();
    }
  });
});
