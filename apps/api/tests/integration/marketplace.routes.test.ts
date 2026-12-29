import { createHmac, randomUUID } from 'node:crypto';
import { config } from '@salon/config';
import {
  appointments,
  branches,
  businessCustomers,
  businesses,
  db,
  staffScheduleShifts,
  staffWorkSchedules,
  users,
} from '@salon/database';
import { GeoapifyAdapter } from '@salon/geocoding';
import { logger } from '@salon/logger';
import { generateTestJwtToken, truncateAllTables } from '@salon/testing';
import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import {
  marketplaceBookingRateLimiter,
  marketplacePlaceIpRateLimiter,
  marketplaceRateLimiter,
} from '../../src/http/middlewares/marketplace-rate-limiter.js';

const PING = '/api/v1/marketplace/ping';
const SEARCH = '/api/v1/marketplace/search';
const PLACES = '/api/v1/marketplace/place-suggestions';

function getUpcomingWednesdayDate(weeksAhead = 1): string {
  const target = new Date();
  target.setUTCDate(target.getUTCDate() + weeksAhead * 7);
  const daysUntilWednesday = (3 - target.getUTCDay() + 7) % 7;
  target.setUTCDate(target.getUTCDate() + daysUntilWednesday);
  return target.toISOString().slice(0, 10);
}

async function publishBusinessAndBranch(businessId: string, branchId: string): Promise<void> {
  await db
    .update(businesses)
    .set({ status: 'active', isPublished: true })
    .where(eq(businesses.id, businessId));
  await db
    .update(branches)
    .set({ status: 'active', isPublished: true })
    .where(eq(branches.id, branchId));
}

describe('Marketplace API Routes Integration Tests', () => {
  const app = createApp();

  // Every other integration test in this package truncates first. Without it this file
  // observes whatever the previous file left behind in the shared `salon_test` database.
  beforeEach(async () => {
    await truncateAllTables(db);
  });

  // The limiters hold in-memory counters keyed by client IP or userId. Reset after the suite.
  afterAll(() => {
    marketplaceRateLimiter.resetKey('::ffff:127.0.0.1');
    marketplaceRateLimiter.resetKey('127.0.0.1');
    marketplaceBookingRateLimiter.resetKey('::ffff:127.0.0.1');
    marketplaceBookingRateLimiter.resetKey('127.0.0.1');
    marketplacePlaceIpRateLimiter.resetKey('::ffff:127.0.0.1');
    marketplacePlaceIpRateLimiter.resetKey('127.0.0.1');
  });

  it('serves an anonymous caller and returns the standard envelope + CORS headers', async () => {
    const frontendUrl = config.marketplace.corsOrigins[0];

    const response = await request(app)
      .get(PING)
      .set('Origin', frontendUrl ?? '');

    expect(response.status).toBe(200);
    // Verified standard platform response envelope.
    expect(response.body.success).toBe(true);
    expect(response.body.error).toBeNull();
    expect(response.body.data).toEqual({ message: 'Pong! Welcome anonymous guest' });
    expect(response.headers['access-control-allow-origin']).toBe(frontendUrl);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  it('orders nearby branches by distance and excludes branches outside the default radius', async () => {
    const [business] = await db
      .insert(businesses)
      .values({
        slug: 'search-salon',
        name: 'Searchable Salon',
        description: 'A salon that should be discoverable',
        email: 'contact@search-salon.com',
        phoneNumber: '+1234567890',
        status: 'active',
        isPublished: true,
      })
      .returning();

    const latitude = 31.52;
    const longitude = 74.35;
    await db.insert(branches).values(
      [
        { name: 'Farther branch', lat: 31.56 },
        { name: 'Closest branch', lat: 31.525 },
        { name: 'Outside the radius', lat: 31.63 },
        { name: 'No confirmed pin', lat: null },
      ].map(({ name, lat }) => ({
        businessId: business.id,
        name,
        timezone: 'Asia/Karachi',
        currency: 'PKR',
        addressLine1: 'Main Road',
        city: 'Lahore',
        countryCode: 'PK',
        latitude: lat?.toString(),
        longitude: lat === null ? undefined : longitude.toString(),
        location:
          lat === null
            ? null
            : sql`ST_SetSRID(ST_MakePoint(${longitude}::float8, ${lat}::float8), 4326)::geography`,
        status: 'active' as const,
        isPublished: true,
      })),
    );

    const response = await request(app)
      .get(SEARCH)
      .query({ lat: latitude, lng: longitude, q: 'search' });

    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('private, no-store');
    expect(response.body.success).toBe(true);
    expect(response.body.data.map((branch: { branchName: string }) => branch.branchName)).toEqual([
      'Closest branch',
      'Farther branch',
    ]);
    expect(response.body.data[0].distanceMeters).toBeGreaterThan(0);
    expect(response.body.data[1].distanceMeters).toBeLessThan(10_000);
    expect(response.body.meta).toMatchObject({ total: 2, limit: 20, offset: 0 });
  });

  it('bounds viewport results to the selected city and includes the visible edge', async () => {
    const [business] = await db
      .insert(businesses)
      .values({
        slug: 'viewport-salon',
        name: 'Viewport Salon',
        email: 'viewport@example.test',
        phoneNumber: '+923001234567',
        status: 'active',
        isPublished: true,
      })
      .returning();
    await db.insert(branches).values(
      [
        { name: 'Inside', city: 'Lahore', lng: 74.35, published: true },
        { name: 'On the edge', city: 'Lahore', lng: 74.4, published: true },
        { name: 'Outside', city: 'Lahore', lng: 74.401, published: true },
        { name: 'Hidden', city: 'Lahore', lng: 74.35, published: false },
        { name: 'Other city', city: 'Islamabad', lng: 74.35, published: true },
        { name: 'Outside catalog', city: 'Faisalabad', lng: 74.35, published: true },
      ].map(({ name, city, lng, published }) => ({
        businessId: business.id,
        name,
        city,
        countryCode: 'PK',
        timezone: 'Asia/Karachi',
        addressLine1: 'Main Road',
        currency: 'PKR',
        status: 'active' as const,
        isPublished: published,
        location: sql`ST_SetSRID(ST_MakePoint(${lng}::float8, 31.5), 4326)::geography`,
      })),
    );
    const bounds = { west: 74.3, south: 31.4, east: 74.4, north: 31.6 };
    const unscoped = await request(app).get(SEARCH).query(bounds).expect(200);
    expect(
      unscoped.body.data.map((branch: { branchName: string }) => branch.branchName).sort(),
    ).toEqual(['Inside', 'On the edge', 'Other city']);
    await request(app)
      .get(SEARCH)
      .query({ ...bounds, city: 'faisalabad' })
      .expect(400);
    await request(app)
      .get(SEARCH)
      .query({ ...bounds, city: 'lahore', west: 74.5 })
      .expect(400);
    const first = await request(app)
      .get(SEARCH)
      .query({ ...bounds, city: 'lahore', limit: 1 })
      .expect(200);
    const second = await request(app)
      .get(SEARCH)
      .query({ ...bounds, city: 'lahore', limit: 1, page: 2 })
      .expect(200);
    expect(first.body.meta.total).toBe(2);
    expect(second.body.meta.total).toBe(2);
    expect([first.body.data[0].branchName, second.body.data[0].branchName].sort()).toEqual([
      'Inside',
      'On the edge',
    ]);
  });

  it('lists curated cities without inventory and searches for the selected branch city', async () => {
    const catalog = await request(app).get('/api/v1/marketplace/cities').expect(200);
    expect(catalog.body.data.cities).toEqual([
      { id: 'islamabad', name: 'Islamabad', countryCode: 'PK' },
      { id: 'lahore', name: 'Lahore', countryCode: 'PK' },
    ]);

    const [business] = await db
      .insert(businesses)
      .values({
        slug: 'two-city-salon',
        name: 'Two City Salon',
        email: 'contact@two-city.test',
        phoneNumber: '+1234567890',
        status: 'active',
        isPublished: true,
      })
      .returning();
    const [lahore, islamabad, locality] = await db
      .insert(branches)
      .values(
        ['Lahore', 'Islamabad', 'Model Town Tehsil', 'Model Town Tehsil'].map((city, index) => ({
          businessId: business.id,
          name: index === 3 ? `${city} Cross-border branch` : `${city} Branch`,
          city,
          timezone: 'Asia/Karachi',
          currency: 'PKR',
          addressLine1: 'Main Road',
          countryCode: index === 3 ? 'IN' : 'PK',
          status: 'active' as const,
          isPublished: true,
        })),
      )
      .returning();

    const response = await request(app).get(SEARCH).query({ city: 'islamabad' }).expect(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({ branchId: islamabad.id, city: 'Islamabad' });
    expect(response.body.data[0].branchId).not.toBe(lahore.id);
    const lahoreSearch = await request(app).get(SEARCH).query({ city: 'lahore' }).expect(200);
    expect(
      lahoreSearch.body.data.map((branch: { branchId: string }) => branch.branchId).sort(),
    ).toEqual([lahore.id, locality.id].sort());
  });

  it('returns only a supported starting city and falls back without exposing the provider response', async () => {
    const lookup = vi
      .spyOn(GeoapifyAdapter.prototype, 'locateIpCity')
      .mockResolvedValueOnce({ city: 'Lahore', countryCode: 'PK' })
      .mockResolvedValueOnce({ city: 'Lahore', countryCode: 'US' })
      .mockResolvedValueOnce(null);
    try {
      const path = '/api/v1/marketplace/starting-city';
      const match = await request(app).get(path).expect(200);
      expect(match.body.data).toEqual({ city: { id: 'lahore', name: 'Lahore' } });
      expect(match.headers['cache-control']).toBe('private, no-store');
      for (let i = 0; i < 2; i++) {
        const fallback = await request(app).get(path).expect(200);
        expect(fallback.body.data).toEqual({ city: null });
      }
    } finally {
      lookup.mockRestore();
    }
  });

  it('validates public place suggestions and applies the lookup limit before calling the provider', async () => {
    const place = { label: 'Centaurus Mall, Islamabad', lat: 33.707, lng: 73.049 };
    const places = [
      { ...place, localities: ['Islamabad'] },
      { label: 'Faisalabad market', lat: 31.4, lng: 73.1, localities: ['Faisalabad'] },
      { label: 'Ambiguous market', lat: 31.4, lng: 73.1, localities: ['Islamabad', 'Lahore'] },
    ];
    const lookup = vi.spyOn(GeoapifyAdapter.prototype, 'suggestPlaces').mockResolvedValue(places);
    try {
      await request(app).get(PLACES).query({ query: 'Ce' }).expect(400);
      await request(app).get(PLACES).query({ query: 'Centaurus', cityId: 'unknown' }).expect(400);
      expect(lookup).not.toHaveBeenCalled();

      for (let attempt = 0; attempt < 10; attempt++) {
        const response = await request(app)
          .get(PLACES)
          .query({ query: 'Centaurus', cityId: 'islamabad' })
          .expect(200);
        expect(response.body.data).toEqual({
          suggestions: [{ ...place, cityId: 'islamabad', cityName: 'Islamabad' }],
        });
        expect(response.headers['cache-control']).toBe('private, no-store');
      }

      await request(app).get(PLACES).query({ query: 'Centaurus' }).expect(429);
      expect(lookup).toHaveBeenCalledTimes(10);
      expect(lookup).toHaveBeenCalledWith(
        { query: 'Centaurus', countryCode: 'PK', proximity: { lat: 33.694, lng: 73.06 } },
        expect.any(AbortSignal),
      );
    } finally {
      lookup.mockRestore();
    }
  });

  it('rejects query exceeding the maximum page limit with a 400 error envelope', async () => {
    const response = await request(app).get(`${SEARCH}?page=11`);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a lone coordinate with a 400 error envelope', async () => {
    const response = await request(app).get(`${SEARCH}?lat=40.7128`);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs safe request details when nearby search fails in the database', async () => {
    const point = { lat: 31.501234, lng: 74.306789 };
    const databaseError = new Error(`Query parameters: ${point.lat},${point.lng}`);
    const transaction = vi.spyOn(db, 'transaction');
    const log = vi.spyOn(logger, 'error').mockImplementation(() => {});
    try {
      transaction.mockRejectedValueOnce(databaseError);
      const response = await request(app)
        .get(SEARCH)
        .set('x-request-id', 'marketplace-search-test')
        .query(point)
        .expect(500);

      expect(transaction).toHaveBeenCalledTimes(1);
      expect(response.body.error).toMatchObject({ code: 'INTERNAL_SERVER_ERROR', details: {} });
      expect(log.mock.calls.filter(([, message]) => message === 'HTTP request failed')).toEqual([
        [
          {
            requestId: 'marketplace-search-test',
            method: 'GET',
            route: '/search',
            statusCode: 500,
            errorCode: 'INTERNAL_SERVER_ERROR',
          },
          'HTTP request failed',
        ],
      ]);
    } finally {
      transaction.mockRestore();
      log.mockRestore();
    }
  });

  describe('Public Availability & Booking', () => {
    it('allows anonymous slot queries and authenticated booking with auto-provisioning', async () => {
      // 1. Setup salon owner and tenant
      const ownerRes = await request(app).post('/api/v1/auth/register').send({
        firstName: 'Owner',
        lastName: 'Salon',
        email: 'salon.owner@example.com',
        password: 'SecurePassword123!',
      });
      const ownerUserId = ownerRes.body.data.user.id;
      const ownerToken = ownerRes.body.data.tokens.accessToken;

      const bizRes = await request(app)
        .post('/api/v1/businesses')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Marketplace Salon',
          slug: 'marketplace-salon',
          email: 'market@salon.com',
          phoneNumber: '+1234567890',
          countryCode: 'US',
          timezone: 'UTC',
          currency: 'USD',
        });
      const businessId = bizRes.body.data.business.id;

      // 2. Setup branch with opening hours (Wednesday 08:00 - 20:00)
      const branchRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/branches`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({
          name: 'Downtown Branch',
          timezone: 'UTC',
          currency: 'USD',
          addressLine1: '500 Market St',
          city: 'San Francisco',
          countryCode: 'US',
          openingHours: [{ dayOfWeek: 3, isClosed: false, opensAt: '08:00', closesAt: '20:00' }],
        });
      const branchId = branchRes.body.data.branch.id;
      await publishBusinessAndBranch(businessId, branchId);

      // 3. Setup service category & service
      const catRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/service-categories`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ name: 'Hair Services' });
      const categoryId = catRes.body.data.category.id;

      const srvRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/services`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({
          categoryId,
          name: 'Styling',
          defaultPrice: '50.00',
          defaultDurationMinutes: 60,
        });
      const serviceId = srvRes.body.data.service.id;

      await request(app)
        .post(`/api/v1/businesses/${businessId}/services/${serviceId}/branches`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ branchId });

      // 4. Setup staff member & shift
      const member = await db.query.businessMembers.findFirst({
        where: (members, { and, eq }) =>
          and(eq(members.businessId, businessId), eq(members.userId, ownerUserId)),
      });
      if (!member) throw new Error('Expected business member to exist');

      const staffRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/staff`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({
          businessMemberId: member.id,
          displayName: 'Stylist Sam',
          jobTitle: 'Stylist',
          employmentType: 'full_time',
        });
      const staffMemberId = staffRes.body.data.staff.id;

      await request(app)
        .post(`/api/v1/businesses/${businessId}/staff/${staffMemberId}/branches`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ branchId });

      await request(app)
        .post(`/api/v1/businesses/${businessId}/staff/${staffMemberId}/services`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ serviceId });

      // Shift: Wednesday (day 3), 09:00 - 17:00
      const [schedule] = await db
        .insert(staffWorkSchedules)
        .values({
          businessId,
          staffMemberId,
          branchId,
          recurrencePattern: 'weekly',
          effectiveFrom: '2020-01-01',
        })
        .returning();
      if (!schedule) throw new Error('Expected schedule to be created');

      await db.insert(staffScheduleShifts).values({
        workScheduleId: schedule.id,
        dayOfWeek: 3,
        startsAt: '09:00:00',
        endsAt: '17:00:00',
      });

      const bookingDate = getUpcomingWednesdayDate(1);

      // 1. Anonymous Availability Query
      const availRes = await request(app)
        .get(
          `/api/v1/marketplace/public/businesses/${businessId}/services/${serviceId}/availability`,
        )
        .query({
          branchId,
          date: bookingDate,
          staffMemberId,
        });

      expect(availRes.status).toBe(200);
      expect(availRes.body.success).toBe(true);
      expect(availRes.body.data.slots.length).toBeGreaterThan(0);
      expect(availRes.body.meta.date).toBe(bookingDate);

      // 2. Unauthenticated Booking Rejection
      const unauthRes = await request(app)
        .post('/api/v1/marketplace/public/appointments')
        .send({
          businessId,
          branchId,
          customerFirstName: 'Guest',
          scheduledStartAt: `${bookingDate}T10:00:00.000Z`,
          segments: [{ serviceId, staffMemberId }],
        });

      expect(unauthRes.status).toBe(401);
      expect(unauthRes.body.success).toBe(false);
      expect(unauthRes.body.error.code).toBe('UNAUTHORIZED');

      // 3. Authenticated Booking with First-Time Customer Auto-Provisioning
      const customerRegisterRes = await request(app).post('/api/v1/auth/register').send({
        firstName: 'Marketplace',
        lastName: 'Buyer',
        email: 'buyer@marketplace.com',
        password: 'SecurePassword123!',
      });
      const buyerToken = customerRegisterRes.body.data.tokens.accessToken;
      const buyerUserId = customerRegisterRes.body.data.user.id;

      const bookRes = await request(app)
        .post('/api/v1/marketplace/public/appointments')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          businessId,
          branchId,
          customerFirstName: 'Marketplace',
          customerLastName: 'Buyer',
          customerPhoneNumber: '+15551234567',
          scheduledStartAt: `${bookingDate}T10:00:00.000Z`,
          segments: [
            {
              serviceId,
              staffMemberId,
            },
          ],
        });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.success).toBe(true);
      expect(bookRes.body.data.appointment).toMatchObject({
        businessId,
        branchId,
        bookingChannel: 'marketplace',
        status: 'pending',
      });

      // Verify customer profile was auto-provisioned in this salon's CRM
      const provisionedCustomer = await db.query.businessCustomers.findFirst({
        where: (bc, { eq, and }) => and(eq(bc.businessId, businessId), eq(bc.userId, buyerUserId)),
      });
      expect(provisionedCustomer).toBeDefined();
      expect(provisionedCustomer?.email).toBe('buyer@marketplace.com');
    });

    it('fails fast and leaves zero CRM customer records when booking preconditions fail (M-01 Fail Fast)', async () => {
      // 1. Setup salon owner and tenant
      const ownerRes = await request(app).post('/api/v1/auth/register').send({
        firstName: 'Owner',
        lastName: 'Salon',
        email: 'salon.owner.failfast@example.com',
        password: 'SecurePassword123!',
      });
      const ownerUserId = ownerRes.body.data.user.id;
      const ownerToken = ownerRes.body.data.tokens.accessToken;

      const bizRes = await request(app)
        .post('/api/v1/businesses')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Marketplace Salon',
          slug: 'marketplace-salon-failfast',
          email: 'market.failfast@salon.com',
          phoneNumber: '+1234567890',
          countryCode: 'US',
          timezone: 'UTC',
          currency: 'USD',
        });
      const businessId = bizRes.body.data.business.id;

      const branchRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/branches`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({
          name: 'Downtown Branch',
          timezone: 'UTC',
          currency: 'USD',
          addressLine1: '500 Market St',
          city: 'San Francisco',
          countryCode: 'US',
          openingHours: [{ dayOfWeek: 3, isClosed: false, opensAt: '08:00', closesAt: '20:00' }],
        });
      const branchId = branchRes.body.data.branch.id;
      await publishBusinessAndBranch(businessId, branchId);

      const member = await db.query.businessMembers.findFirst({
        where: (members, { and, eq }) =>
          and(eq(members.businessId, businessId), eq(members.userId, ownerUserId)),
      });
      if (!member) throw new Error('Expected business member to exist');

      const staffRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/staff`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({
          businessMemberId: member.id,
          displayName: 'Stylist Sam',
          jobTitle: 'Stylist',
          employmentType: 'full_time',
        });
      const staffMemberId = staffRes.body.data.staff.id;

      // 2. Attacker registers on marketplace
      const attackerRegisterRes = await request(app).post('/api/v1/auth/register').send({
        firstName: 'Attacker',
        lastName: 'Bob',
        email: 'attacker.bob@example.com',
        password: 'SecurePassword123!',
      });
      const attackerToken = attackerRegisterRes.body.data.tokens.accessToken;
      const attackerUserId = attackerRegisterRes.body.data.user.id;

      // 3. Attacker calls booking with non-existent service ID
      const bookRes = await request(app)
        .post('/api/v1/marketplace/public/appointments')
        .set('Authorization', `Bearer ${attackerToken}`)
        .send({
          businessId,
          branchId,
          customerFirstName: 'Bob',
          customerLastName: 'Attacker',
          customerPhoneNumber: '+15550009999',
          scheduledStartAt: `${getUpcomingWednesdayDate(1)}T10:00:00.000Z`,
          segments: [
            {
              serviceId: '00000000-0000-0000-0000-000000000000',
              staffMemberId,
            },
          ],
        });

      expect(bookRes.status).toBe(404);
      expect(bookRes.body.success).toBe(false);

      // 4. CRITICAL INVARIANT: Zero customer record created in business_customers
      const customerInDb = await db.query.businessCustomers.findFirst({
        where: (bc, { eq }) => eq(bc.userId, attackerUserId),
      });
      expect(customerInDb).toBeUndefined();
    });

    it('creates an isolated customer profile and NEVER claims an existing walk-in profile when phone matches (M-01 Phone Isolation)', async () => {
      // 1. Setup salon owner and tenant
      const ownerRes = await request(app).post('/api/v1/auth/register').send({
        firstName: 'Owner',
        lastName: 'Salon',
        email: 'salon.owner.phoneiso@example.com',
        password: 'SecurePassword123!',
      });
      const ownerUserId = ownerRes.body.data.user.id;
      const ownerToken = ownerRes.body.data.tokens.accessToken;

      const bizRes = await request(app)
        .post('/api/v1/businesses')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Marketplace Salon',
          slug: 'marketplace-salon-phoneiso',
          email: 'market.phoneiso@salon.com',
          phoneNumber: '+1234567890',
          countryCode: 'US',
          timezone: 'UTC',
          currency: 'USD',
        });
      const businessId = bizRes.body.data.business.id;

      const branchRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/branches`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({
          name: 'Downtown Branch',
          timezone: 'UTC',
          currency: 'USD',
          addressLine1: '500 Market St',
          city: 'San Francisco',
          countryCode: 'US',
          openingHours: [{ dayOfWeek: 3, isClosed: false, opensAt: '08:00', closesAt: '20:00' }],
        });
      const branchId = branchRes.body.data.branch.id;
      await publishBusinessAndBranch(businessId, branchId);

      const catRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/service-categories`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ name: 'Hair Services' });
      const categoryId = catRes.body.data.category.id;

      const srvRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/services`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({
          categoryId,
          name: 'Styling',
          defaultPrice: '50.00',
          defaultDurationMinutes: 60,
        });
      const serviceId = srvRes.body.data.service.id;

      await request(app)
        .post(`/api/v1/businesses/${businessId}/services/${serviceId}/branches`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ branchId });

      const member = await db.query.businessMembers.findFirst({
        where: (members, { and, eq }) =>
          and(eq(members.businessId, businessId), eq(members.userId, ownerUserId)),
      });
      if (!member) throw new Error('Expected business member to exist');

      const staffRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/staff`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({
          businessMemberId: member.id,
          displayName: 'Stylist Sam',
          jobTitle: 'Stylist',
          employmentType: 'full_time',
        });
      const staffMemberId = staffRes.body.data.staff.id;

      await request(app)
        .post(`/api/v1/businesses/${businessId}/staff/${staffMemberId}/branches`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ branchId });

      await request(app)
        .post(`/api/v1/businesses/${businessId}/staff/${staffMemberId}/services`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ serviceId });

      const [schedule] = await db
        .insert(staffWorkSchedules)
        .values({
          businessId,
          staffMemberId,
          branchId,
          recurrencePattern: 'weekly',
          effectiveFrom: '2020-01-01',
        })
        .returning();
      if (!schedule) throw new Error('Expected schedule to be created');

      await db.insert(staffScheduleShifts).values({
        workScheduleId: schedule.id,
        dayOfWeek: 3,
        startsAt: '09:00:00',
        endsAt: '17:00:00',
      });

      // 2. Physical Front Desk enters a walk-in record for Alice with phone +15550199 (userId is NULL)
      const [aliceWalkIn] = await db
        .insert(businessCustomers)
        .values({
          businessId,
          userId: null,
          firstName: 'Alice',
          lastName: 'Walker',
          phoneNumber: '+15550199',
          email: null,
        })
        .returning();

      // 3. Bob registers on marketplace
      const bobRegisterRes = await request(app).post('/api/v1/auth/register').send({
        firstName: 'Bob',
        lastName: 'Market',
        email: 'bob.phoneiso@example.com',
        password: 'SecurePassword123!',
      });
      const bobToken = bobRegisterRes.body.data.tokens.accessToken;
      const bobUserId = bobRegisterRes.body.data.user.id;

      // 4. Bob books using Alice's phone number +15550199
      const bookRes = await request(app)
        .post('/api/v1/marketplace/public/appointments')
        .set('Authorization', `Bearer ${bobToken}`)
        .send({
          businessId,
          branchId,
          customerFirstName: 'Bob',
          customerLastName: 'Market',
          customerPhoneNumber: '+15550199',
          scheduledStartAt: `${getUpcomingWednesdayDate(1)}T11:00:00.000Z`,
          segments: [{ serviceId, staffMemberId }],
        });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.success).toBe(true);

      // 5. Verify Alice's walk-in record was NOT claimed: userId remains NULL!
      const reloadedAlice = await db.query.businessCustomers.findFirst({
        where: (bc, { eq }) => eq(bc.id, aliceWalkIn.id),
      });
      expect(reloadedAlice?.userId).toBeNull();

      // 6. Verify Bob has a distinct, isolated customer record in this salon
      const bobCustomer = await db.query.businessCustomers.findFirst({
        where: (bc, { eq }) => eq(bc.userId, bobUserId),
      });
      expect(bobCustomer).toBeDefined();
      expect(bobCustomer?.id).not.toBe(aliceWalkIn.id);
      expect(bobCustomer?.phoneNumber).toBe('+15550199');
    });
  });

  describe('Atomic booking & first-booking race (M-01 / M-06)', () => {
    // Shared salon + service setup for the two M-01 regression tests.
    async function createMarketplaceSalon() {
      const ownerRes = await request(app).post('/api/v1/auth/register').send({
        firstName: 'Owner',
        lastName: 'Salon',
        email: 'owner.m01test@example.com',
        password: 'SecurePassword123!',
      });
      const ownerToken = ownerRes.body.data.tokens.accessToken;

      const bizRes = await request(app)
        .post('/api/v1/businesses')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'M01 Atomic Salon',
          slug: 'm01-atomic-salon',
          email: 'm01atomic@salon.com',
          phoneNumber: '+1234567890',
          countryCode: 'US',
          timezone: 'UTC',
          currency: 'USD',
        });
      const businessId = bizRes.body.data.business.id;

      const branchRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/branches`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({
          name: 'Downtown',
          timezone: 'UTC',
          currency: 'USD',
          addressLine1: '1 St',
          city: 'San Francisco',
          countryCode: 'US',
          openingHours: [{ dayOfWeek: 3, isClosed: false, opensAt: '08:00', closesAt: '20:00' }],
        });
      const branchId = branchRes.body.data.branch.id;
      await publishBusinessAndBranch(businessId, branchId);

      const catRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/service-categories`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ name: 'Hair' });

      const srvRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/services`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({
          categoryId: catRes.body.data.category.id,
          name: 'Cut',
          defaultPrice: '50.00',
          defaultDurationMinutes: 60,
        });
      const serviceId = srvRes.body.data.service.id;

      await request(app)
        .post(`/api/v1/businesses/${businessId}/services/${serviceId}/branches`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ branchId });
      const member = await db.query.businessMembers.findFirst({
        where: (members, { and, eq }) =>
          and(eq(members.businessId, businessId), eq(members.userId, ownerRes.body.data.user.id)),
      });
      if (!member) throw new Error('Expected business member to exist');

      const staffRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/staff`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({
          businessMemberId: member.id,
          displayName: 'Stylist Sam',
          jobTitle: 'Stylist',
          employmentType: 'full_time',
        });
      const staffMemberId = staffRes.body.data.staff.id;

      await request(app)
        .post(`/api/v1/businesses/${businessId}/staff/${staffMemberId}/branches`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ branchId });
      await request(app)
        .post(`/api/v1/businesses/${businessId}/staff/${staffMemberId}/services`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ serviceId });

      const [schedule] = await db
        .insert(staffWorkSchedules)
        .values({
          businessId,
          staffMemberId,
          branchId,
          recurrencePattern: 'weekly',
          effectiveFrom: '2020-01-01',
        })
        .returning();
      if (!schedule) throw new Error('Expected schedule to be created');

      await db.insert(staffScheduleShifts).values({
        workScheduleId: schedule.id,
        dayOfWeek: 3,
        startsAt: '09:00:00',
        endsAt: '17:00:00',
      });

      return { businessId, branchId, serviceId, staffMemberId, ownerToken };
    }

    async function registerBuyer(email: string) {
      return request(app).post('/api/v1/auth/register').send({
        firstName: 'X',
        lastName: 'Y',
        email,
        password: 'SecurePassword123!',
      });
    }

    it('returns availability that fits the full service selection for the same specialist', async () => {
      const { businessId, branchId, serviceId, staffMemberId, ownerToken } =
        await createMarketplaceSalon();
      const original = await db.query.services.findFirst({
        where: (service) => eq(service.id, serviceId),
      });
      if (!original?.categoryId) throw new Error('Expected a service category');
      const ownerHeaders = { Authorization: `Bearer ${ownerToken}`, 'x-business-id': businessId };
      const extra = await request(app)
        .post(`/api/v1/businesses/${businessId}/services`)
        .set(ownerHeaders)
        .send({
          categoryId: original.categoryId,
          name: 'Color',
          defaultPrice: '80.00',
          defaultDurationMinutes: 60,
        })
        .expect(201);
      const extraId = extra.body.data.service.id;
      await request(app)
        .post(`/api/v1/businesses/${businessId}/services/${extraId}/branches`)
        .set(ownerHeaders)
        .send({ branchId })
        .expect(201);
      await request(app)
        .post(`/api/v1/businesses/${businessId}/staff/${staffMemberId}/services`)
        .set(ownerHeaders)
        .send({ serviceId: extraId })
        .expect(201);

      const path = `/api/v1/marketplace/public/businesses/${businessId}/services/${serviceId}/availability`;
      const date = getUpcomingWednesdayDate(1);
      const lookup = () => request(app).get(path).query({ branchId, date, staffMemberId });
      const single = await lookup().expect(200);
      const combined = await lookup().query({ additionalServiceIds: extraId }).expect(200);
      const lastStart = (result: typeof single) => result.body.data.slots.at(-1)?.startsAt;
      expect(lastStart(single)).toBe(`${date}T16:00:00.000Z`);
      expect(lastStart(combined)).toBe(`${date}T15:00:00.000Z`);
      await lookup()
        .query({ additionalServiceIds: Array(5).fill(extraId).join(',') })
        .expect(400);
    });

    it('links an existing customer only after the account email is verified', async () => {
      const { businessId, branchId, serviceId, staffMemberId } = await createMarketplaceSalon();
      const email = 'verified-booking@example.test';
      const buyer = await registerBuyer(email);
      const userId = buyer.body.data.user.id;
      const [walkIn] = await db
        .insert(businessCustomers)
        .values({
          businessId,
          firstName: 'Walk-in',
          email,
        })
        .returning();
      if (!walkIn) throw new Error('Expected a walk-in fixture');

      const book = () =>
        request(app)
          .post('/api/v1/marketplace/public/appointments')
          .set('Authorization', `Bearer ${buyer.body.data.tokens.accessToken}`)
          .send({
            businessId,
            branchId,
            customerFirstName: 'Client',
            scheduledStartAt: `${getUpcomingWednesdayDate(1)}T10:00:00.000Z`,
            segments: [{ serviceId, staffMemberId }],
          });

      const blocked = await book().expect(403);
      expect(blocked.body.error.details.email).toBe('Email verification required');
      const unchanged = await db.query.businessCustomers.findFirst({
        where: eq(businessCustomers.id, walkIn.id),
      });
      expect(unchanged?.userId).toBeNull();
      expect(
        await db.query.appointments.findFirst({ where: eq(appointments.businessId, businessId) }),
      ).toBeUndefined();

      await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, userId));
      const booked = await book().expect(201);
      expect(booked.body.data.appointment.businessCustomerId).toBe(walkIn.id);
    });

    it('leaves zero CRM customer records when the requested slot is already taken', async () => {
      const { businessId, branchId, serviceId, staffMemberId } = await createMarketplaceSalon();
      const slotIso = `${getUpcomingWednesdayDate(1)}T10:00:00.000Z`;

      // 1. First user books the slot -> occupies it.
      const buyer1 = await registerBuyer('buyer-a.m01@example.com');
      const bookedA = await request(app)
        .post('/api/v1/marketplace/public/appointments')
        .set('Authorization', `Bearer ${buyer1.body.data.tokens.accessToken}`)
        .send({
          businessId,
          branchId,
          customerFirstName: 'Alice',
          scheduledStartAt: slotIso,
          segments: [{ serviceId, staffMemberId }],
        });
      expect(bookedA.status).toBe(201);

      // 2. Second user books the SAME slot. The booking must now fail with 409,
      //    and NOT leave a single CRM customer record for the failed user.
      const buyer2 = await registerBuyer('buyer-b.m01@example.com');
      const bookedB = await request(app)
        .post('/api/v1/marketplace/public/appointments')
        .set('Authorization', `Bearer ${buyer2.body.data.tokens.accessToken}`)
        .send({
          businessId,
          branchId,
          customerFirstName: 'Bob',
          scheduledStartAt: slotIso,
          segments: [{ serviceId, staffMemberId }],
        });
      expect(bookedB.status).toBe(409);
      expect(bookedB.body.success).toBe(false);

      const buyer2Customer = await db.query.businessCustomers.findFirst({
        where: (bc, { eq }) => eq(bc.userId, buyer2.body.data.user.id),
      });
      expect(buyer2Customer).toBeUndefined();
    });

    it('provisions exactly ONE customer row under concurrent first-time bookings (M-06)', async () => {
      const { businessId, branchId, serviceId, staffMemberId } = await createMarketplaceSalon();
      const buyer = await registerBuyer('racer.m01@example.com');
      const token = buyer.body.data.tokens.accessToken;

      // Two concurrent first-time bookings, on distinct slots.
      const slotA = `${getUpcomingWednesdayDate(1)}T13:00:00.000Z`;
      const slotB = `${getUpcomingWednesdayDate(2)}T13:00:00.000Z`;
      const [a, b] = await Promise.all([
        request(app)
          .post('/api/v1/marketplace/public/appointments')
          .set('Authorization', `Bearer ${token}`)
          .send({
            businessId,
            branchId,
            customerFirstName: 'Race',
            scheduledStartAt: slotA,
            segments: [{ serviceId, staffMemberId }],
          }),
        request(app)
          .post('/api/v1/marketplace/public/appointments')
          .set('Authorization', `Bearer ${token}`)
          .send({
            businessId,
            branchId,
            customerFirstName: 'Race',
            scheduledStartAt: slotB,
            segments: [{ serviceId, staffMemberId }],
          }),
      ]);

      expect(a.status).toBe(201);
      expect(b.status).toBe(201);

      // Exactly ONE customer row for this tenant + user: the loser's create
      // collision is retried and returns the winner's row (M-06) - no duplicate,
      // no 500, no orphan.
      const rows = await db.query.businessCustomers.findMany({
        where: (bc, { eq }) => eq(bc.userId, buyer.body.data.user.id),
      });
      expect(rows).toHaveLength(1);
    });
  });

  describe('Phase 1 P0 boundary & auth guards (M-02, M-05, M-08)', () => {
    function createExpiredJwtToken(): string {
      const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString(
        'base64url',
      );
      const payload = Buffer.from(
        JSON.stringify({
          userId: randomUUID(),
          email: 'expired@example.com',
          exp: Math.floor(Date.now() / 1000) - 60,
        }),
      ).toString('base64url');
      const signature = createHmac('sha256', config.secret.jwt)
        .update(`${header}.${payload}`)
        .digest('base64url');
      return `${header}.${payload}.${signature}`;
    }

    it('rejects malformed UUID path parameters on availability with 400 VALIDATION_ERROR (M-05)', async () => {
      const response = await request(app).get(
        '/api/v1/marketplace/public/businesses/not-a-uuid/services/123/availability?branchId=358bfa79-2479-450f-a9cb-b09eb583c276&date=2030-12-04',
      );

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects malformed slug path parameters on business lookup with 400 VALIDATION_ERROR (M-05)', async () => {
      const response = await request(app).get('/api/v1/marketplace/businesses/Invalid_Slug!');

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects overrideDurationMinutes on public appointment creation with 400 VALIDATION_ERROR (M-02)', async () => {
      const token = generateTestJwtToken(
        { userId: randomUUID(), email: 'm02@example.com' },
        config.secret.jwt,
      );

      const response = await request(app)
        .post('/api/v1/marketplace/public/appointments')
        .set('Authorization', `Bearer ${token}`)
        .send({
          businessId: randomUUID(),
          branchId: randomUUID(),
          customerFirstName: 'Client',
          scheduledStartAt: '2030-12-04T10:00:00.000Z',
          segments: [
            {
              serviceId: randomUUID(),
              staffMemberId: randomUUID(),
              overrideDurationMinutes: 1,
            },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 401 TOKEN_EXPIRED when POST /public/appointments receives an expired JWT (M-08)', async () => {
      const expiredToken = createExpiredJwtToken();

      const response = await request(app)
        .post('/api/v1/marketplace/public/appointments')
        .set('Authorization', `Bearer ${expiredToken}`)
        .send({
          businessId: randomUUID(),
          branchId: randomUUID(),
          customerFirstName: 'Client',
          scheduledStartAt: '2030-12-04T10:00:00.000Z',
          segments: [{ serviceId: randomUUID(), staffMemberId: randomUUID() }],
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('TOKEN_EXPIRED');
    });
  });

  describe('Phase 2 policy & abuse controls (M-03, M-04, M-07)', () => {
    it('returns 404 when querying availability or booking at an unpublished business/branch (M-03)', async () => {
      const ownerRes = await request(app).post('/api/v1/auth/register').send({
        firstName: 'Private',
        lastName: 'Owner',
        email: 'private.m03@example.com',
        password: 'SecurePassword123!',
      });
      const ownerToken = ownerRes.body.data.tokens.accessToken;

      const bizRes = await request(app)
        .post('/api/v1/businesses')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Unpublished Salon',
          slug: 'unpublished-salon-m03',
          email: 'private@salon.com',
          phoneNumber: '+1234567890',
          countryCode: 'US',
          timezone: 'UTC',
          currency: 'USD',
        });
      const businessId = bizRes.body.data.business.id;

      const branchRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/branches`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({
          name: 'Hidden Branch',
          timezone: 'UTC',
          currency: 'USD',
          addressLine1: '10 Hidden St',
          city: 'Austin',
          countryCode: 'US',
          openingHours: [{ dayOfWeek: 3, isClosed: false, opensAt: '08:00', closesAt: '20:00' }],
        });
      const branchId = branchRes.body.data.branch.id;
      const dateStr = getUpcomingWednesdayDate(1);

      const availRes = await request(app)
        .get(
          `/api/v1/marketplace/public/businesses/${businessId}/services/${randomUUID()}/availability`,
        )
        .query({ branchId, date: dateStr });

      expect(availRes.status).toBe(404);

      const buyerToken = generateTestJwtToken(
        { userId: randomUUID(), email: 'buyer-m03@example.com' },
        config.secret.jwt,
      );
      const bookRes = await request(app)
        .post('/api/v1/marketplace/public/appointments')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          businessId,
          branchId,
          customerFirstName: 'Buyer',
          scheduledStartAt: `${dateStr}T10:00:00.000Z`,
          segments: [{ serviceId: randomUUID(), staffMemberId: randomUUID() }],
        });

      expect(bookRes.status).toBe(404);
    });

    it('rejects >5 segments and dates beyond 60-day horizon with 400 VALIDATION_ERROR (M-04)', async () => {
      const token = generateTestJwtToken(
        { userId: randomUUID(), email: 'm04@example.com' },
        config.secret.jwt,
      );
      const businessId = randomUUID();
      const branchId = randomUUID();

      const tooManySegmentsRes = await request(app)
        .post('/api/v1/marketplace/public/appointments')
        .set('Authorization', `Bearer ${token}`)
        .send({
          businessId,
          branchId,
          customerFirstName: 'Client',
          scheduledStartAt: `${getUpcomingWednesdayDate(1)}T10:00:00.000Z`,
          segments: Array.from({ length: 6 }, () => ({
            serviceId: randomUUID(),
            staffMemberId: randomUUID(),
          })),
        });

      expect(tooManySegmentsRes.status).toBe(400);
      expect(tooManySegmentsRes.body.error.code).toBe('VALIDATION_ERROR');

      const farFuture = new Date(Date.now() + 65 * 24 * 60 * 60 * 1000).toISOString();
      const tooFarRes = await request(app)
        .post('/api/v1/marketplace/public/appointments')
        .set('Authorization', `Bearer ${token}`)
        .send({
          businessId,
          branchId,
          customerFirstName: 'Client',
          scheduledStartAt: farFuture,
          segments: [{ serviceId: randomUUID(), staffMemberId: randomUUID() }],
        });

      expect(tooFarRes.status).toBe(400);
      expect(tooFarRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('caps open pending bookings at 3 per user and rejects customer self-overlap (M-04, M-07)', async () => {
      const ownerRes = await request(app).post('/api/v1/auth/register').send({
        firstName: 'Cap',
        lastName: 'Owner',
        email: 'owner.m04m07@example.com',
        password: 'SecurePassword123!',
      });
      const ownerToken = ownerRes.body.data.tokens.accessToken;

      const bizRes = await request(app)
        .post('/api/v1/businesses')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Policy Salon',
          slug: 'policy-salon-m04-m07',
          email: 'policy@salon.com',
          phoneNumber: '+1234567890',
          countryCode: 'US',
          timezone: 'UTC',
          currency: 'USD',
        });
      const businessId = bizRes.body.data.business.id;

      const branchRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/branches`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({
          name: 'Main Branch',
          timezone: 'UTC',
          currency: 'USD',
          addressLine1: '1 Main',
          city: 'Miami',
          countryCode: 'US',
          openingHours: [{ dayOfWeek: 3, isClosed: false, opensAt: '08:00', closesAt: '20:00' }],
        });
      const branchId = branchRes.body.data.branch.id;
      await publishBusinessAndBranch(businessId, branchId);

      const catRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/service-categories`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ name: 'Hair' });
      const srvRes = await request(app)
        .post(`/api/v1/businesses/${businessId}/services`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({
          categoryId: catRes.body.data.category.id,
          name: 'Styling',
          defaultPrice: '50.00',
          defaultDurationMinutes: 60,
        });
      const serviceId = srvRes.body.data.service.id;

      await request(app)
        .post(`/api/v1/businesses/${businessId}/services/${serviceId}/branches`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ branchId });

      const staffRes1 = await request(app)
        .post(`/api/v1/businesses/${businessId}/staff`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ displayName: 'Stylist One', jobTitle: 'Stylist', employmentType: 'full_time' });
      const staffId1 = staffRes1.body.data.staff.id;

      const staffRes2 = await request(app)
        .post(`/api/v1/businesses/${businessId}/staff`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('x-business-id', businessId)
        .send({ displayName: 'Stylist Two', jobTitle: 'Stylist', employmentType: 'full_time' });
      const staffId2 = staffRes2.body.data.staff.id;

      for (const staffMemberId of [staffId1, staffId2]) {
        await request(app)
          .post(`/api/v1/businesses/${businessId}/staff/${staffMemberId}/branches`)
          .set('Authorization', `Bearer ${ownerToken}`)
          .set('x-business-id', businessId)
          .send({ branchId });
        await request(app)
          .post(`/api/v1/businesses/${businessId}/staff/${staffMemberId}/services`)
          .set('Authorization', `Bearer ${ownerToken}`)
          .set('x-business-id', businessId)
          .send({ serviceId });

        const [schedule] = await db
          .insert(staffWorkSchedules)
          .values({
            businessId,
            staffMemberId,
            branchId,
            recurrencePattern: 'weekly',
            effectiveFrom: '2020-01-01',
          })
          .returning();
        if (!schedule) throw new Error('Expected schedule to be created');

        await db.insert(staffScheduleShifts).values({
          workScheduleId: schedule.id,
          dayOfWeek: 3,
          startsAt: '09:00:00',
          endsAt: '18:00:00',
        });
      }

      const buyerRes = await request(app).post('/api/v1/auth/register').send({
        firstName: 'Busy',
        lastName: 'Client',
        email: 'busy.client@example.com',
        password: 'SecurePassword123!',
      });
      const buyerToken = buyerRes.body.data.tokens.accessToken;
      const wednesday1 = getUpcomingWednesdayDate(1);
      const wednesday2 = getUpcomingWednesdayDate(2);

      // Booking 1: 10:00 on week 1 with Stylist One
      const first = await request(app)
        .post('/api/v1/marketplace/public/appointments')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          businessId,
          branchId,
          customerFirstName: 'Busy',
          scheduledStartAt: `${wednesday1}T10:00:00.000Z`,
          segments: [{ serviceId, staffMemberId: staffId1 }],
        });
      expect(first.status).toBe(201);

      // M-07: Overlapping booking at 10:30 with Stylist Two must return 409 CONFLICT
      const selfOverlap = await request(app)
        .post('/api/v1/marketplace/public/appointments')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          businessId,
          branchId,
          customerFirstName: 'Busy',
          scheduledStartAt: `${wednesday1}T10:30:00.000Z`,
          segments: [{ serviceId, staffMemberId: staffId2 }],
        });
      expect(selfOverlap.status).toBe(409);

      // Bookings 2 and 3 (distinct slots) succeed, reaching max 3 active pending bookings
      const second = await request(app)
        .post('/api/v1/marketplace/public/appointments')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          businessId,
          branchId,
          customerFirstName: 'Busy',
          scheduledStartAt: `${wednesday1}T12:00:00.000Z`,
          segments: [{ serviceId, staffMemberId: staffId1 }],
        });
      expect(second.status).toBe(201);

      const bookUpcoming = (hour: string) =>
        request(app)
          .post('/api/v1/marketplace/public/appointments')
          .set('Authorization', `Bearer ${buyerToken}`)
          .send({
            businessId,
            branchId,
            customerFirstName: 'Busy',
            scheduledStartAt: `${wednesday2}T${hour}:00:00.000Z`,
            segments: [{ serviceId, staffMemberId: staffId1 }],
          });
      const finalAttempts = await Promise.all([bookUpcoming('10'), bookUpcoming('12')]);
      expect(finalAttempts.map(({ status }) => status).sort()).toEqual([201, 429]);
      const bookings = await db.query.appointments.findMany({
        where: eq(appointments.businessId, businessId),
      });
      expect(bookings.filter(({ status }) => status === 'pending')).toHaveLength(3);
    });
  });

  // Must stay LAST: this test exhausts the shared per-IP rate-limit budget.
  it('rate limits the public surface and returns the standard error envelope', async () => {
    const limit = config.marketplace.rateLimit.max;
    let lastResponse = await request(app).get(PING);

    // Drive until the limiter trips rather than assuming a fixed count.
    for (let i = 0; i <= limit && lastResponse.status === 200; i += 1) {
      lastResponse = await request(app).get(PING);
    }

    expect(lastResponse.status).toBe(429);
    expect(lastResponse.body.success).toBe(false);
    expect(lastResponse.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(lastResponse.headers['ratelimit-limit']).toBeDefined();
  });
});
