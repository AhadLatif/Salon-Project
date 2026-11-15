import { businessMembers, db } from '@salon/database';
import { truncateAllTables } from '@salon/testing';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

describe('Business Routes Integration Tests', () => {
  const app = createApp();
  let accessToken: string;

  beforeEach(async () => {
    await truncateAllTables(db);

    const registerResponse = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Alice',
      lastName: 'Owner',
      email: 'alice.owner@example.com',
      password: 'SecurePassword123!',
    });
    accessToken = registerResponse.body.data.tokens.accessToken;
  });

  it('POST /api/v1/businesses - should create a business with Owner role', async () => {
    const response = await request(app)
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

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.business.name).toBe('Alice Salon');
    expect(response.body.data.business.slug).toBe('alice-salon');
    // Contract guard: `ownerUserId` is NOT part of the published OpenAPI schema (business.openapi.ts).
    // It used to leak here as a synthesised value that cost an extra JOIN on every read — and in the
    // list endpoint it reported the CALLER's id as the owner. Assert absence so it cannot creep back.
    expect(response.body.data.business).not.toHaveProperty('ownerUserId');
    expect(response.body).toHaveProperty('error', null);
  });

  it('GET /api/v1/businesses/me - should return businesses for authenticated user', async () => {
    await request(app)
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

    const response = await request(app)
      .get('/api/v1/businesses/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.businesses).toHaveLength(1);
    expect(response.body.data.businesses[0].name).toBe('Alice Salon');
    // Shape parity: the list endpoint used to hand-pick a subset of columns and silently omit
    // `verifiedAt`, so one entity had two different shapes depending on the endpoint. `getUserBusinesses`
    // now selects every `businesses` column, so list and detail must expose the same field set.
    expect(response.body.data.businesses[0]).toHaveProperty('verifiedAt');
    expect(response.body.data.businesses[0]).not.toHaveProperty('ownerUserId');
  });

  it('GET /api/v1/businesses/:id - should require x-business-id header', async () => {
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

    const businessId = businessResponse.body.data.business.id;

    const response = await request(app)
      .get(`/api/v1/businesses/${businessId}`)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(400);
    expect(response.body.error.message).toContain('Missing or invalid x-business-id');
  });

  it('GET /api/v1/businesses/:id - should return business with valid x-business-id', async () => {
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

    const businessId = businessResponse.body.data.business.id;

    const response = await request(app)
      .get(`/api/v1/businesses/${businessId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.business.id).toBe(businessId);
  });

  it('PATCH /api/v1/businesses/:id - should allow Owner to update business settings', async () => {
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

    const businessId = businessResponse.body.data.business.id;

    const response = await request(app)
      .patch(`/api/v1/businesses/${businessId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId)
      .send({
        name: 'Alice Salon & Spa',
        description: 'Luxury haircuts and treatments',
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.business.name).toBe('Alice Salon & Spa');
    expect(response.body.data.business.description).toBe('Luxury haircuts and treatments');
  });

  it('PATCH /api/v1/businesses/:id - should reject non-owner member without business.update permission with 403 Forbidden', async () => {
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

    const businessId = businessResponse.body.data.business.id;

    // Register a second user (Elena Stylist)
    const elenaRegister = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Elena',
      lastName: 'Stylist',
      email: 'elena.stylist@example.com',
      password: 'SecurePassword123!',
    });
    const elenaToken = elenaRegister.body.data.tokens.accessToken;
    const elenaUserId = elenaRegister.body.data.user.id;

    // Ensure standard system roles exist by calling GET /roles
    const rolesRes = await request(app)
      .get(`/api/v1/businesses/${businessId}/roles`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId);
    expect(rolesRes.status).toBe(200);

    const lowRole = rolesRes.body.data.roles.find((r: { name: string }) => r.name === 'Low');
    expect(lowRole).toBeDefined();

    // Add Elena as an active member with the 'Low' role
    await db.insert(businessMembers).values({
      businessId,
      userId: elenaUserId,
      roleId: lowRole.id,
      status: 'active',
    });

    // Elena tries to update business settings
    const response = await request(app)
      .patch(`/api/v1/businesses/${businessId}`)
      .set('Authorization', `Bearer ${elenaToken}`)
      .set('x-business-id', businessId)
      .send({
        name: 'Elena Renamed Salon',
      });

    expect(response.status).toBe(403);
    expect(response.body.success).toBe(false);
    expect(response.body.error.message).toContain("Missing required permission 'business.update'");
  });

  it('PATCH /api/v1/businesses/:id - should reject non-member with 403 Forbidden', async () => {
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

    const businessId = businessResponse.body.data.business.id;

    // Register an outsider
    const outsiderRegister = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Outsider',
      lastName: 'User',
      email: 'outsider@example.com',
      password: 'SecurePassword123!',
    });
    const outsiderToken = outsiderRegister.body.data.tokens.accessToken;

    const response = await request(app)
      .patch(`/api/v1/businesses/${businessId}`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .set('x-business-id', businessId)
      .send({
        name: 'Hacked Salon Name',
      });

    expect(response.status).toBe(403);
    expect(response.body.success).toBe(false);
  });

  it('PATCH /api/v1/businesses/:id - should reject unauthenticated request with 401 Unauthorized', async () => {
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

    const businessId = businessResponse.body.data.business.id;

    const response = await request(app)
      .patch(`/api/v1/businesses/${businessId}`)
      .set('x-business-id', businessId)
      .send({
        name: 'Unauthenticated Rename',
      });

    expect(response.status).toBe(401);
  });
});
