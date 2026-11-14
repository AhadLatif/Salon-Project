import { db } from '@salon/database';
import { truncateAllTables } from '@salon/testing';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

describe('RBAC Routes Integration Tests', () => {
  const app = createApp();
  let accessToken: string;
  let businessId: string;

  beforeEach(async () => {
    await truncateAllTables(db);

    const registerResponse = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Alice',
      lastName: 'Owner',
      email: 'alice.owner@example.com',
      password: 'SecurePassword123!',
    });
    accessToken = registerResponse.body.data.tokens.accessToken;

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

  it('GET /api/v1/businesses/permissions/catalog - should return permissions catalog', async () => {
    const response = await request(app)
      .get('/api/v1/businesses/permissions/catalog')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.permissions).toBeDefined();
    expect(Array.isArray(response.body.data.permissions)).toBe(true);
  });

  it('GET /api/v1/businesses/:id/roles - should require auth and tenant context', async () => {
    const response = await request(app)
      .get(`/api/v1/businesses/${businessId}/roles`)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(400);
    expect(response.body.error.message).toContain('Missing or invalid x-business-id');
  });

  it('GET /api/v1/businesses/:id/roles - should return Owner role with valid tenant context', async () => {
    const response = await request(app)
      .get(`/api/v1/businesses/${businessId}/roles`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.roles).toHaveLength(6);
    expect(response.body.data.roles[0].name).toBe('Owner');
    const roleNames = response.body.data.roles.map((r: { name: string }) => r.name);
    expect(roleNames).toContain('High');
    expect(roleNames).toContain('Medium');
    expect(roleNames).toContain('Low');
    expect(roleNames).toContain('Basic');
    expect(roleNames).toContain('No access');
  });

  it('POST /api/v1/businesses/:id/roles - should create a custom role', async () => {
    const response = await request(app)
      .post(`/api/v1/businesses/${businessId}/roles`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId)
      .send({
        name: 'Manager',
        description: 'Can manage appointments',
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.role.name).toBe('Manager');
  });

  it('POST /api/v1/businesses/:id/roles - should reject duplicate role name', async () => {
    await request(app)
      .post(`/api/v1/businesses/${businessId}/roles`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId)
      .send({
        name: 'Manager',
        description: 'First',
      });

    const response = await request(app)
      .post(`/api/v1/businesses/${businessId}/roles`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId)
      .send({
        name: 'Manager',
        description: 'Duplicate',
      });

    expect(response.status).toBe(409);
    expect(response.body.success).toBe(false);
  });

  it('PATCH /api/v1/businesses/:id/roles/:roleId - should update role permissions', async () => {
    const createResponse = await request(app)
      .post(`/api/v1/businesses/${businessId}/roles`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId)
      .send({
        name: 'Manager',
        description: 'Can manage appointments',
      });

    const roleId = createResponse.body.data.role.id;

    const response = await request(app)
      .patch(`/api/v1/businesses/${businessId}/roles/${roleId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId)
      .send({
        permissions: [],
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.role.permissions).toHaveLength(0);
  });

  it('PATCH /api/v1/businesses/:id/roles/:roleId - should update role name and description', async () => {
    const createResponse = await request(app)
      .post(`/api/v1/businesses/${businessId}/roles`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId)
      .send({
        name: 'Supervisor',
        description: 'Original description',
      });

    const roleId = createResponse.body.data.role.id;

    const response = await request(app)
      .patch(`/api/v1/businesses/${businessId}/roles/${roleId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId)
      .send({
        name: 'Senior Supervisor',
        description: 'Updated description',
        permissions: [],
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.role.name).toBe('Senior Supervisor');
    expect(response.body.data.role.description).toBe('Updated description');
  });

  it('DELETE /api/v1/businesses/:id/roles/:roleId - should delete a custom role', async () => {
    const createResponse = await request(app)
      .post(`/api/v1/businesses/${businessId}/roles`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId)
      .send({
        name: 'Intern',
        description: 'Temporary role',
      });

    const roleId = createResponse.body.data.role.id;

    const deleteResponse = await request(app)
      .delete(`/api/v1/businesses/${businessId}/roles/${roleId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId);

    expect(deleteResponse.status).toBe(200);
    expect(deleteResponse.body.success).toBe(true);
    expect(deleteResponse.body.data.deleted).toBe(true);

    // Verify it is gone from role list
    const listResponse = await request(app)
      .get(`/api/v1/businesses/${businessId}/roles`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId);

    expect(
      listResponse.body.data.roles.find((r: { id: string }) => r.id === roleId),
    ).toBeUndefined();
  });

  it('DELETE /api/v1/businesses/:id/roles/:roleId - should reject deleting system Owner role', async () => {
    const listResponse = await request(app)
      .get(`/api/v1/businesses/${businessId}/roles`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId);

    const ownerRole = listResponse.body.data.roles.find(
      (r: { name: string }) => r.name === 'Owner',
    );
    expect(ownerRole).toBeDefined();

    const deleteResponse = await request(app)
      .delete(`/api/v1/businesses/${businessId}/roles/${ownerRole.id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId);

    expect(deleteResponse.status).toBe(403);
    expect(deleteResponse.body.success).toBe(false);
  });

  it('GET /api/v1/businesses/:id/members - should list business members with roles', async () => {
    const res = await request(app)
      .get(`/api/v1/businesses/${businessId}/members`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.members)).toBe(true);
    expect(res.body.data.members.length).toBeGreaterThanOrEqual(1);

    const ownerMember = res.body.data.members.find(
      (m: { roleName: string }) => m.roleName === 'Owner',
    );
    expect(ownerMember).toBeDefined();
    expect(ownerMember.isSystemRole).toBe(true);
  });

  it('PATCH /api/v1/businesses/:id/members/:memberId/role - should reject reassigning sole Owner role', async () => {
    const membersRes = await request(app)
      .get(`/api/v1/businesses/${businessId}/members`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId);

    const ownerMember = membersRes.body.data.members.find(
      (m: { roleName: string }) => m.roleName === 'Owner',
    );

    // Create a custom role to attempt reassignment to
    const createRoleRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/roles`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId)
      .send({
        name: `Assistant ${Date.now()}`,
        permissions: [],
      });

    const newRoleId = createRoleRes.body.data.role.id;

    const patchRes = await request(app)
      .patch(`/api/v1/businesses/${businessId}/members/${ownerMember.id}/role`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId)
      .send({ roleId: newRoleId });

    expect(patchRes.status).toBe(403);
    expect(patchRes.body.success).toBe(false);
  });

  it('GET /api/v1/businesses/:id/me/permissions - should return owner permissions for business owner', async () => {
    const res = await request(app)
      .get(`/api/v1/businesses/${businessId}/me/permissions`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.roleName).toBe('Owner');
    expect(res.body.data.isOwner).toBe(true);
    expect(Array.isArray(res.body.data.permissions)).toBe(true);
    expect(res.body.data.permissions.length).toBeGreaterThan(0);
    expect(res.body.data.permissions).toContain('business.read');
    expect(res.body.data.permissions).toContain('staff.invite');
  });

  it('GET /api/v1/businesses/:id/me/permissions - should reject without x-business-id header', async () => {
    const res = await request(app)
      .get(`/api/v1/businesses/${businessId}/me/permissions`)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('Missing or invalid x-business-id');
  });

  it('GET /api/v1/businesses/:businessId/me/permissions - should reject tenant context mismatch (IDOR) with 403 Forbidden', async () => {
    const res = await request(app)
      .get(`/api/v1/businesses/00000000-0000-0000-0000-000000000000/me/permissions`)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-business-id', businessId);

    expect(res.status).toBe(403);
    expect(res.body.error.message).toContain(
      'Tenant context does not match the requested resource path',
    );
  });
});
