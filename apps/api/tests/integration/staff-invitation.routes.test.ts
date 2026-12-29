import { db } from '@salon/database';
import { truncateAllTables } from '@salon/testing';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import { createApp } from '../../src/app.js';

/**
 * End-to-end coverage of the Fresha-style "Add team member" flow:
 * schedule-only vs invited members, the 'active'-only tenant gate, resend,
 * revoke-on-deactivate, upgrade via PATCH, and invitation inspect/accept.
 *
 * In NODE_ENV=test the identity module always uses ConsoleEmailService, so the
 * raw invitation token is captured from the console log line (never from the DB,
 * which only stores its SHA-256 hash).
 */
describe('Staff Invitation Routes Integration Tests', () => {
  const app = createApp();
  let ownerToken: string;
  let businessId: string;
  let infoSpy: MockInstance<typeof console.info>;

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  /** Returns the raw token from the most recent console invitation email. */
  function lastInvitationToken(): string {
    const lines = infoSpy.mock.calls
      .map((call) => String(call[0]))
      .filter((line) => line.includes('Staff invitation sent to'));
    const last = lines.at(-1);
    const match = last?.match(/token=([a-f0-9]{64})/);
    if (!match?.[1]) throw new Error('No invitation email was dispatched');
    return match[1];
  }

  function invitationCount(): number {
    return infoSpy.mock.calls.filter((call) => String(call[0]).includes('Staff invitation sent to'))
      .length;
  }

  async function createStaff(body: Record<string, unknown>) {
    return request(app)
      .post(`/api/v1/businesses/${businessId}/staff`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId)
      .send(body);
  }

  beforeEach(async () => {
    await truncateAllTables(db);
    infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

    const registerResponse = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Alice',
      lastName: 'Owner',
      email: 'alice.owner@example.com',
      password: 'SecurePassword123!',
    });
    ownerToken = registerResponse.body.data.tokens.accessToken;

    const businessResponse = await request(app)
      .post('/api/v1/businesses')
      .set(auth(ownerToken))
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

  afterEach(() => {
    infoSpy.mockRestore();
  });

  it('requires consent before replacing the shared browser session without a partner bearer', async () => {
    const created = await createStaff({ displayName: 'Maya Lin', email: 'maya@example.com' });
    expect(created.status).toBe(201);
    const token = lastInvitationToken();

    const browser = request.agent(app);
    const login = await browser.post('/api/v1/auth/login').send({
      email: 'alice.owner@example.com',
      password: 'SecurePassword123!',
    });
    expect(login.status).toBe(200);

    const payload = { token, password: 'MayaPassword123!' };
    const beforeConsent = await browser.post('/api/v1/auth/invitations/accept').send(payload);
    expect(beforeConsent.status).toBe(409);
    expect(beforeConsent.body.error.code).toBe('ACTIVE_SESSION_CONFLICT');
    expect(beforeConsent.headers['set-cookie']).toBeUndefined();

    const accepted = await browser.post('/api/v1/auth/invitations/accept').send({
      ...payload,
      confirmSessionSwitch: true,
    });
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.user.email).toBe('maya@example.com');
  });

  it('should create a schedule-only member without email, login or invitation', async () => {
    // Act
    const response = await createStaff({ displayName: 'Sam Schedule', email: null });

    // Assert
    expect(response.status).toBe(201);
    expect(response.body.data.staff.invitationStatus).toBe('schedule_only');
    expect(response.body.data.staff.email).toBeNull();
    expect(invitationCount()).toBe(0);

    // Verify no placeholder user row was created in the global users table
    const allUsers = await db.query.users.findMany();
    expect(allUsers).toHaveLength(1);
    expect(allUsers[0]?.primaryEmail).toBe('alice.owner@example.com');
  });

  it('should create an invited member, send an invitation, and allow immediate branch setup', async () => {
    // Act
    const response = await createStaff({
      displayName: 'Maya Lin',
      email: 'Maya@Example.com',
    });

    // Assert
    expect(response.status).toBe(201);
    expect(response.body.data.staff.invitationStatus).toBe('invited');
    expect(response.body.data.staff.email).toBe('maya@example.com');
    expect(response.body.data.staff.roleName).toBeTruthy();
    expect(invitationCount()).toBe(1);

    // Owner can configure branches while the invite is still pending
    const branchResponse = await request(app)
      .post(`/api/v1/businesses/${businessId}/branches`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId)
      .send({
        name: 'Downtown',
        timezone: 'America/New_York',
        currency: 'USD',
        addressLine1: '123 Main St',
        city: 'New York',
        countryCode: 'US',
        openingHours: [{ dayOfWeek: 1, isClosed: false, opensAt: '09:00', closesAt: '17:00' }],
      });
    const assign = await request(app)
      .post(`/api/v1/businesses/${businessId}/staff/${response.body.data.staff.id}/branches`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId)
      .send({ branchId: branchResponse.body.data.branch.id, isPrimary: true });
    expect(assign.status).toBe(201);
  });

  it('should reject a roleId belonging to another business and leave no orphan rows', async () => {
    // Arrange — a role owned by a different business
    const otherBusiness = await request(app).post('/api/v1/businesses').set(auth(ownerToken)).send({
      name: 'Other Salon',
      slug: 'other-salon',
      email: 'other@example.com',
      phoneNumber: '+1234567891',
      countryCode: 'US',
      timezone: 'America/New_York',
      currency: 'USD',
    });
    const otherBusinessId = otherBusiness.body.data.business.id;
    const foreignRole = await db.query.businessRoles.findFirst({
      where: (roles, { eq }) => eq(roles.businessId, otherBusinessId),
    });
    if (!foreignRole) throw new Error('Expected a seeded role for the other business');

    // Act
    const response = await createStaff({
      displayName: 'Intruder',
      email: 'intruder@example.com',
      roleId: foreignRole.id,
    });

    // Assert
    expect(response.status).toBe(403);
    const orphanUser = await db.query.users.findFirst({
      where: (users, { eq }) => eq(users.primaryEmail, 'intruder@example.com'),
    });
    expect(orphanUser).toBeUndefined();
    expect(invitationCount()).toBe(0);
  });

  it('should complete the invite → inspect → accept → workspace access lifecycle', async () => {
    // Arrange
    const created = await createStaff({ displayName: 'Maya Lin', email: 'maya@example.com' });
    const staffId = created.body.data.staff.id;
    const token = lastInvitationToken();

    // Verify no shadow user exists in global users before invitation acceptance
    const userBeforeAccept = await db.query.users.findFirst({
      where: (u, { eq }) => eq(u.primaryEmail, 'maya@example.com'),
    });
    expect(userBeforeAccept).toBeUndefined();

    // Inspect
    const inspect = await request(app).get('/api/v1/auth/invitations/inspect').query({ token });
    expect(inspect.status).toBe(200);
    expect(inspect.body.data.invitation ?? inspect.body.data).toMatchObject({
      email: 'maya@example.com',
      businessId,
      businessName: 'Alice Salon',
      requiresPasswordSetup: true,
    });

    // Missing password for a new account → 400 without burning the token
    const noPassword = await request(app).post('/api/v1/auth/invitations/accept').send({ token });
    expect(noPassword.status).toBe(400);

    // Accept
    const accept = await request(app)
      .post('/api/v1/auth/invitations/accept')
      .send({ token, password: 'MayaPassword123!' });
    expect(accept.status).toBe(200);
    expect(accept.body.data.businessId).toBe(businessId);
    expect(accept.body.data.tokens.accessToken).toBeTruthy();
    expect(accept.body.data.tokens.refreshToken).toBeUndefined();
    const setCookie = accept.headers['set-cookie'];
    const cookies = Array.isArray(setCookie) ? setCookie : [String(setCookie)];
    expect(cookies.some((c) => c.startsWith('salon_refresh_token=') && /HttpOnly/i.test(c))).toBe(
      true,
    );

    // The invitee now sees the business and can use tenant routes
    const staffToken = accept.body.data.tokens.accessToken;
    const myBusinesses = await request(app).get('/api/v1/businesses/me').set(auth(staffToken));
    expect(myBusinesses.status).toBe(200);
    expect(myBusinesses.body.data.businesses.map((b: { id: string }) => b.id)).toContain(
      businessId,
    );

    // Owner sees the member as active
    const details = await request(app)
      .get(`/api/v1/businesses/${businessId}/staff/${staffId}`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId);
    expect(details.body.data.staff.invitationStatus).toBe('active');

    // The invitee can now log in with the password they set
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'maya@example.com', password: 'MayaPassword123!' });
    expect(login.status).toBe(200);

    // Replay of the consumed token fails
    const replay = await request(app)
      .post('/api/v1/auth/invitations/accept')
      .send({ token, password: 'MayaPassword123!' });
    expect(replay.status).toBe(400);
  });

  it('should block an invited existing user from the tenant until they accept', async () => {
    // Arrange — Bob already has a platform account
    const bobRegister = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Bob',
      lastName: 'Barber',
      email: 'bob@example.com',
      password: 'BobPassword123!',
    });
    const bobToken = bobRegister.body.data.tokens.accessToken;
    await createStaff({ displayName: 'Bob Barber', email: 'bob@example.com' });

    // Act & Assert — pending invite grants no workspace access (tenant gate only)
    const beforeAccept = await request(app)
      .get(`/api/v1/businesses/${businessId}`)
      .set(auth(bobToken))
      .set('x-business-id', businessId);
    expect(beforeAccept.status).toBe(403);

    const myBusinesses = await request(app).get('/api/v1/businesses/me').set(auth(bobToken));
    expect(myBusinesses.body.data.businesses).toHaveLength(0);

    // Inspect reports an existing account
    const token = lastInvitationToken();
    const inspect = await request(app).get('/api/v1/auth/invitations/inspect').query({ token });
    expect((inspect.body.data.invitation ?? inspect.body.data).requiresPasswordSetup).toBe(false);

    // Wrong password → 401 and the token is NOT consumed
    const wrong = await request(app)
      .post('/api/v1/auth/invitations/accept')
      .send({ token, password: 'WrongPassword123!' });
    expect(wrong.status).toBe(401);

    // Accept while signed in as Bob (no password needed)
    const accept = await request(app)
      .post('/api/v1/auth/invitations/accept')
      .set(auth(bobToken))
      .send({ token });
    expect(accept.status).toBe(200);

    // Tenant gate now admits Bob (RBAC still governs individual features by role)
    const afterAccept = await request(app)
      .get(`/api/v1/businesses/${businessId}`)
      .set(auth(bobToken))
      .set('x-business-id', businessId);
    expect(afterAccept.status).toBe(200);
  });

  it('should resend an invitation, invalidating the previous token', async () => {
    // Arrange
    const created = await createStaff({ displayName: 'Maya Lin', email: 'maya@example.com' });
    const staffId = created.body.data.staff.id;
    const firstToken = lastInvitationToken();

    // Act
    const resend = await request(app)
      .post(`/api/v1/businesses/${businessId}/staff/${staffId}/resend-invite`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId);

    // Assert
    expect(resend.status).toBe(200);
    expect(resend.body.data.invitation.email).toBe('maya@example.com');
    const secondToken = lastInvitationToken();
    expect(secondToken).not.toBe(firstToken);

    const oldInspect = await request(app)
      .get('/api/v1/auth/invitations/inspect')
      .query({ token: firstToken });
    expect(oldInspect.status).toBe(400);

    const newInspect = await request(app)
      .get('/api/v1/auth/invitations/inspect')
      .query({ token: secondToken });
    expect(newInspect.status).toBe(200);
  });

  it('should reject resend for schedule-only (400) and already-active (409) members', async () => {
    // Schedule-only
    const scheduleOnly = await createStaff({ displayName: 'Sam Schedule' });
    const resendScheduleOnly = await request(app)
      .post(
        `/api/v1/businesses/${businessId}/staff/${scheduleOnly.body.data.staff.id}/resend-invite`,
      )
      .set(auth(ownerToken))
      .set('x-business-id', businessId);
    expect(resendScheduleOnly.status).toBe(400);

    // Already active (accepted)
    const invited = await createStaff({ displayName: 'Maya Lin', email: 'maya@example.com' });
    await request(app)
      .post('/api/v1/auth/invitations/accept')
      .send({ token: lastInvitationToken(), password: 'MayaPassword123!' });
    const resendActive = await request(app)
      .post(`/api/v1/businesses/${businessId}/staff/${invited.body.data.staff.id}/resend-invite`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId);
    expect(resendActive.status).toBe(409);
  });

  it('should upgrade a schedule-only member to invited via PATCH with an email', async () => {
    // Arrange
    const created = await createStaff({ displayName: 'Sam Schedule' });
    const staffId = created.body.data.staff.id;

    // Act
    const patch = await request(app)
      .patch(`/api/v1/businesses/${businessId}/staff/${staffId}`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId)
      .send({ email: 'sam@example.com' });

    // Assert
    expect(patch.status).toBe(200);
    expect(patch.body.data.staff.invitationStatus).toBe('invited');
    expect(patch.body.data.staff.email).toBe('sam@example.com');
    expect(invitationCount()).toBe(1);
  });

  it('should refuse to change the login email of an active member', async () => {
    // Arrange
    const created = await createStaff({ displayName: 'Maya Lin', email: 'maya@example.com' });
    await request(app)
      .post('/api/v1/auth/invitations/accept')
      .send({ token: lastInvitationToken(), password: 'MayaPassword123!' });

    // Act
    const patch = await request(app)
      .patch(`/api/v1/businesses/${businessId}/staff/${created.body.data.staff.id}`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId)
      .send({ email: 'hijack@example.com' });

    // Assert
    expect(patch.status).toBe(400);
    expect(patch.body.error.details.email).toBeDefined();
  });

  it('should revoke a pending invitation when the staff member is deactivated', async () => {
    // Arrange
    const created = await createStaff({ displayName: 'Maya Lin', email: 'maya@example.com' });
    const token = lastInvitationToken();

    // Act
    const deactivate = await request(app)
      .delete(`/api/v1/businesses/${businessId}/staff/${created.body.data.staff.id}`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId);
    expect(deactivate.status).toBe(200);

    // Assert — the stale link can no longer be used
    const accept = await request(app)
      .post('/api/v1/auth/invitations/accept')
      .send({ token, password: 'MayaPassword123!' });
    expect(accept.status).toBe(400);
  });

  it('should auto-provision Owner staff profile on business creation and allow accepted Basic-role invitee to read staff and book appointments', async () => {
    // 1. Owner should automatically appear in GET /staff immediately after business creation
    const initialStaffRes = await request(app)
      .get(`/api/v1/businesses/${businessId}/staff`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId);
    expect(initialStaffRes.status).toBe(200);
    const ownerStaff = initialStaffRes.body.data.staff.find(
      (s: { email: string | null }) => s.email === 'alice.owner@example.com',
    );
    expect(ownerStaff).toBeDefined();
    expect(ownerStaff.displayName).toBe('Alice Owner');
    expect(ownerStaff.roleName).toBe('Owner');
    expect(ownerStaff.invitationStatus).toBe('active');

    // 2. Setup a branch and service
    const branchRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/branches`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId)
      .send({
        name: 'Main Branch',
        timezone: 'UTC',
        currency: 'USD',
        addressLine1: '123 Main St',
        city: 'New York',
        countryCode: 'US',
        openingHours: [{ dayOfWeek: 3, isClosed: false, opensAt: '08:00', closesAt: '20:00' }],
      });
    expect(branchRes.status).toBe(201);
    const branchId = branchRes.body.data.branch.id;

    const catRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/service-categories`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId)
      .send({ name: 'Hair' });
    const serviceRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/services`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId)
      .send({
        categoryId: catRes.body.data.category.id,
        name: 'Haircut',
        defaultPrice: '50.00',
        defaultDurationMinutes: 30,
      });
    const serviceId = serviceRes.body.data.service.id;

    // 3. Invite a Basic-role staff member and accept the invitation
    const createdStaffRes = await createStaff({
      displayName: 'Qalb i Momin',
      email: 'qalbimomin@example.com',
    });
    expect(createdStaffRes.status).toBe(201);
    const invitedStaffId = createdStaffRes.body.data.staff.id;
    const token = lastInvitationToken();

    await request(app)
      .post(`/api/v1/businesses/${businessId}/staff/${invitedStaffId}/branches`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId)
      .send({ branchId, isPrimary: true });

    await request(app)
      .post(`/api/v1/businesses/${businessId}/staff/${invitedStaffId}/services`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId)
      .send({ serviceId, isBookable: true });

    const acceptRes = await request(app)
      .post('/api/v1/auth/invitations/accept')
      .send({ token, password: 'QalbPassword123!' });
    expect(acceptRes.status).toBe(200);
    const qalbToken = acceptRes.body.data.tokens.accessToken;

    // 4. Qalb (Basic role) can fetch GET /staff to resolve own staffMemberId on the calendar
    const qalbStaffListRes = await request(app)
      .get(`/api/v1/businesses/${businessId}/staff`)
      .set(auth(qalbToken))
      .set('x-business-id', businessId);
    expect(qalbStaffListRes.status).toBe(200);
    const qalbStaffProfile = qalbStaffListRes.body.data.staff.find(
      (s: { email: string | null }) => s.email === 'qalbimomin@example.com',
    );
    expect(qalbStaffProfile).toBeDefined();
    expect(qalbStaffProfile.id).toBe(invitedStaffId);

    const refreshedOwnerStaff = qalbStaffListRes.body.data.staff.find(
      (s: { email: string | null }) => s.email === 'alice.owner@example.com',
    );
    expect(refreshedOwnerStaff).toBeDefined();
    expect(refreshedOwnerStaff.branchIds).toEqual([]);
    expect(refreshedOwnerStaff.serviceIds).toEqual([]);

    // 5. Qalb (Basic role) can book a walk-in appointment on their own schedule
    const bookByQalbRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/appointments`)
      .set(auth(qalbToken))
      .set('x-business-id', businessId)
      .set('x-branch-id', branchId)
      .send({
        branchId,
        scheduledStartAt: '2030-06-19T10:00:00.000Z', // Wednesday
        bookingChannel: 'walk_in',
        segments: [
          {
            serviceId,
            staffMemberId: qalbStaffProfile.id,
          },
        ],
      });
    expect(bookByQalbRes.status).toBe(201);
    expect(bookByQalbRes.body.data.appointment.segments[0].staffMemberId).toBe(invitedStaffId);

    // 6. The owner's profile becomes bookable after explicit branch and service setup.
    const assignOwnerBranch = await request(app)
      .post(`/api/v1/businesses/${businessId}/staff/${ownerStaff.id}/branches`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId)
      .send({ branchId, isPrimary: true });
    expect(assignOwnerBranch.status).toBe(201);

    const assignOwnerService = await request(app)
      .post(`/api/v1/businesses/${businessId}/staff/${ownerStaff.id}/services`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId)
      .send({ serviceId, isBookable: true });
    expect(assignOwnerService.status).toBe(201);

    const bookForOwnerRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/appointments`)
      .set(auth(ownerToken))
      .set('x-business-id', businessId)
      .set('x-branch-id', branchId)
      .send({
        branchId,
        scheduledStartAt: '2030-06-19T11:00:00.000Z', // Wednesday
        bookingChannel: 'walk_in',
        segments: [
          {
            serviceId,
            staffMemberId: ownerStaff.id,
          },
        ],
      });
    expect(bookForOwnerRes.status).toBe(201);
    expect(bookForOwnerRes.body.data.appointment.segments[0].staffMemberId).toBe(ownerStaff.id);
  });
});
