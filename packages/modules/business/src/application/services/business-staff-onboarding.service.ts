import {
  ConflictError,
  ForbiddenError,
  OWNER_ROLE_NAME,
  ResourceNotFoundError,
  ValidationError,
} from '@salon/shared';
import type {
  BusinessMemberStatus,
  IBusinessRepository,
} from '../ports/business-repository.port.js';
import type { IIdentityStaffInvitationPort } from '../ports/identity-staff-invitation.port.js';

export interface ProvisionStaffMembershipInput {
  businessId: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string | null;
  roleId: string | null;
}

export interface ProvisionedStaffMembership {
  businessId: string;
  businessName: string;
  businessMemberId: string;
  userId: string | null;
  email: string | null;
  roleId: string;
  roleName: string;
  invitationStatus: BusinessMemberStatus;
  shouldSendInvitation: boolean;
  createdNewMember: boolean;
}

export interface StaffMemberAccessMetadata {
  email: string | null;
  invitationStatus: BusinessMemberStatus;
  roleId: string;
  roleName: string;
}

export interface IBusinessStaffOnboardingService {
  provisionStaffMembership(
    input: ProvisionStaffMembershipInput,
  ): Promise<ProvisionedStaffMembership>;
  rollbackProvisionedMembership(
    provisioned: Pick<
      ProvisionedStaffMembership,
      'businessId' | 'businessMemberId' | 'createdNewMember'
    >,
  ): Promise<void>;
  dispatchInvitationForProvisionedMember(params: {
    businessId: string;
    businessName: string;
    businessMemberId: string;
    userId: string | null;
    toEmail: string;
    firstName?: string | undefined;
    lastName?: string | undefined;
    inviteeName: string;
    roleId: string;
    roleName: string;
  }): Promise<{ expiresAt: Date }>;
  resendStaffInvitation(params: {
    businessId: string;
    businessMemberId: string;
    inviteeName: string;
  }): Promise<{ email: string; expiresAt: Date }>;
  upgradeOrUpdateStaffAccess(params: {
    businessId: string;
    businessMemberId: string;
    inviteeName: string;
    email?: string | null | undefined;
    roleId?: string | null | undefined;
  }): Promise<StaffMemberAccessMetadata | null>;
  revokePendingInvitation(businessId: string, businessMemberId: string): Promise<void>;
  activateInvitedMember(
    businessId: string,
    businessMemberId: string,
    expectedUserId: string,
  ): Promise<void>;
  getMembersAccessMetadata(
    businessId: string,
    businessMemberIds: string[],
  ): Promise<Map<string, StaffMemberAccessMetadata>>;
  getOwnerStaffBootstrap(
    businessId: string,
  ): Promise<{ businessMemberId: string; displayName: string } | null>;
}

/**
 * Coordinates workspace membership provisioning, invitation lifecycle, and
 * contact/status enrichment between `@salon/business` and `@salon/identity`
 * so `@salon/staff` only interacts with a single narrow port.
 */
export class BusinessStaffOnboardingService implements IBusinessStaffOnboardingService {
  constructor(
    private readonly businessRepository: IBusinessRepository,
    private readonly identityPort: IIdentityStaffInvitationPort,
  ) {}

  async provisionStaffMembership(
    input: ProvisionStaffMembershipInput,
  ): Promise<ProvisionedStaffMembership> {
    if (
      !this.businessRepository.resolveOrCreateStaffRole ||
      !this.businessRepository.findBusinessMemberByUserId ||
      !this.businessRepository.createBusinessMemberWithStatus ||
      !this.businessRepository.updateBusinessMemberOnboarding
    ) {
      throw new Error('BusinessRepository does not implement staff onboarding methods.');
    }

    const business = await this.businessRepository.findById(input.businessId);
    if (!business) {
      throw new ResourceNotFoundError('Business not found');
    }

    const normalizedEmail = input.email?.trim().toLowerCase() || null;

    // 1. Validate or resolve RBAC role inside this business BEFORE creating any member row
    const resolvedRole = await this.businessRepository.resolveOrCreateStaffRole(
      input.businessId,
      input.roleId,
    );

    // 2. Schedule-only staff: no email, no login, and no row in `users` (`user_id = NULL`)
    if (!normalizedEmail) {
      const createdMember = await this.businessRepository.createBusinessMemberWithStatus({
        businessId: input.businessId,
        userId: null,
        invitedEmail: null,
        roleId: resolvedRole.roleId,
        status: 'schedule_only',
      });

      return {
        businessId: input.businessId,
        businessName: business.name,
        businessMemberId: createdMember.id,
        userId: null,
        email: null,
        roleId: resolvedRole.roleId,
        roleName: resolvedRole.roleName,
        invitationStatus: 'schedule_only',
        shouldSendInvitation: false,
        createdNewMember: true,
      };
    }

    // 3. Invited staff: check if a platform account already exists for this email
    const existingUser = await this.identityPort.findUserByEmail(normalizedEmail);
    const resolvedUserId = existingUser?.userId ?? null;
    const resolvedEmail = existingUser?.email ?? normalizedEmail;

    // 4. Check if this user or invited email already holds a membership in this business
    let existingMember = resolvedUserId
      ? await this.businessRepository.findBusinessMemberByUserId(input.businessId, resolvedUserId)
      : null;

    if (!existingMember && this.businessRepository.findBusinessMemberByInvitedEmail) {
      existingMember = await this.businessRepository.findBusinessMemberByInvitedEmail(
        input.businessId,
        normalizedEmail,
      );
    }

    if (existingMember) {
      // SECURITY: Never downgrade an already-active member (e.g. Owner adding themselves to the roster)
      if (existingMember.status === 'active') {
        return {
          businessId: input.businessId,
          businessName: business.name,
          businessMemberId: existingMember.id,
          userId: existingMember.userId,
          email: resolvedEmail,
          roleId: existingMember.roleId,
          roleName: existingMember.roleName,
          invitationStatus: 'active',
          shouldSendInvitation: false,
          createdNewMember: false,
        };
      }

      await this.businessRepository.updateBusinessMemberOnboarding({
        businessId: input.businessId,
        memberId: existingMember.id,
        userId: resolvedUserId,
        invitedEmail: resolvedEmail,
        roleId: resolvedRole.roleId,
        status: 'invited',
      });

      return {
        businessId: input.businessId,
        businessName: business.name,
        businessMemberId: existingMember.id,
        userId: resolvedUserId,
        email: resolvedEmail,
        roleId: resolvedRole.roleId,
        roleName: resolvedRole.roleName,
        invitationStatus: 'invited',
        shouldSendInvitation: true,
        createdNewMember: false,
      };
    }

    const createdMember = await this.businessRepository.createBusinessMemberWithStatus({
      businessId: input.businessId,
      userId: resolvedUserId,
      invitedEmail: resolvedEmail,
      roleId: resolvedRole.roleId,
      status: 'invited',
    });

    return {
      businessId: input.businessId,
      businessName: business.name,
      businessMemberId: createdMember.id,
      userId: resolvedUserId,
      email: resolvedEmail,
      roleId: resolvedRole.roleId,
      roleName: resolvedRole.roleName,
      invitationStatus: 'invited',
      shouldSendInvitation: true,
      createdNewMember: true,
    };
  }

  async rollbackProvisionedMembership(
    provisioned: Pick<
      ProvisionedStaffMembership,
      'businessId' | 'businessMemberId' | 'createdNewMember'
    >,
  ): Promise<void> {
    if (provisioned.createdNewMember && this.businessRepository.deleteBusinessMemberById) {
      await this.businessRepository.deleteBusinessMemberById(
        provisioned.businessId,
        provisioned.businessMemberId,
      );
    }
  }

  async dispatchInvitationForProvisionedMember(params: {
    businessId: string;
    businessName: string;
    businessMemberId: string;
    userId: string | null;
    toEmail: string;
    firstName?: string | undefined;
    lastName?: string | undefined;
    inviteeName: string;
    roleId: string;
    roleName: string;
  }): Promise<{ expiresAt: Date }> {
    return await this.identityPort.issueAndSendInvitation({
      userId: params.userId,
      toEmail: params.toEmail,
      firstName: params.firstName,
      lastName: params.lastName,
      inviteeName: params.inviteeName,
      businessId: params.businessId,
      businessName: params.businessName,
      businessMemberId: params.businessMemberId,
      roleId: params.roleId,
      roleName: params.roleName,
    });
  }

  async resendStaffInvitation(params: {
    businessId: string;
    businessMemberId: string;
    inviteeName: string;
  }): Promise<{ email: string; expiresAt: Date }> {
    if (
      !this.businessRepository.findBusinessMemberById ||
      !this.businessRepository.updateBusinessMemberOnboarding
    ) {
      throw new Error('BusinessRepository does not implement staff onboarding methods.');
    }

    const business = await this.businessRepository.findById(params.businessId);
    if (!business) {
      throw new ResourceNotFoundError('Business not found');
    }

    const member = await this.businessRepository.findBusinessMemberById(
      params.businessId,
      params.businessMemberId,
    );
    if (!member) {
      throw new ResourceNotFoundError('Business member not found');
    }

    if (member.status === 'active') {
      throw new ConflictError(
        'This team member has already accepted their invitation and is active.',
      );
    }

    let email = member.invitedEmail ?? null;
    if (!email && member.userId) {
      const emailMap = await this.identityPort.getUserEmailsByIds([member.userId]);
      email = emailMap.get(member.userId) ?? null;
    }

    if (!email) {
      throw new ValidationError(
        'Cannot send an invitation to a schedule-only team member without an email address.',
        {
          email: 'Add an email address to this team member before sending an invitation.',
        },
      );
    }

    if (member.status !== 'invited') {
      await this.businessRepository.updateBusinessMemberOnboarding({
        businessId: params.businessId,
        memberId: member.id,
        invitedEmail: email,
        status: 'invited',
      });
    }

    const { expiresAt } = await this.identityPort.issueAndSendInvitation({
      userId: member.userId,
      toEmail: email,
      inviteeName: params.inviteeName,
      businessId: params.businessId,
      businessName: business.name,
      businessMemberId: member.id,
      roleId: member.roleId,
      roleName: member.roleName,
    });

    return { email, expiresAt };
  }

  async upgradeOrUpdateStaffAccess(params: {
    businessId: string;
    businessMemberId: string;
    inviteeName: string;
    email?: string | null | undefined;
    roleId?: string | null | undefined;
  }): Promise<StaffMemberAccessMetadata | null> {
    if (
      !this.businessRepository.findBusinessMemberById ||
      !this.businessRepository.findBusinessMemberByUserId ||
      !this.businessRepository.resolveOrCreateStaffRole ||
      !this.businessRepository.updateBusinessMemberOnboarding
    ) {
      return null;
    }

    const business = await this.businessRepository.findById(params.businessId);
    const member = await this.businessRepository.findBusinessMemberById(
      params.businessId,
      params.businessMemberId,
    );
    if (!business || !member) return null;

    let currentEmail = member.invitedEmail ?? null;
    if (!currentEmail && member.userId) {
      const emailMap = await this.identityPort.getUserEmailsByIds([member.userId]);
      currentEmail = emailMap.get(member.userId) ?? null;
    }
    let currentUserId = member.userId;
    let currentRoleId = member.roleId;
    let currentRoleName = member.roleName;
    let currentStatus = member.status;
    let shouldSendInvite = false;

    // 1. Validate ALL preconditions BEFORE applying any database mutations
    let pendingRoleUpdate: { roleId: string; roleName: string } | null = null;
    if (params.roleId !== undefined && params.roleId !== null && params.roleId !== currentRoleId) {
      if (currentRoleName.toLowerCase() === OWNER_ROLE_NAME.toLowerCase()) {
        throw new ForbiddenError(
          'Cannot reassign the role of the business Owner. Use the Transfer Ownership process instead.',
        );
      }

      pendingRoleUpdate = await this.businessRepository.resolveOrCreateStaffRole(
        params.businessId,
        params.roleId,
      );
    }

    const hasEmailUpdate = params.email !== undefined;
    const requestedEmail = hasEmailUpdate ? params.email?.trim().toLowerCase() || null : undefined;
    const isEmailChanging =
      hasEmailUpdate && requestedEmail !== (currentEmail?.toLowerCase() ?? null);

    let targetExistingUser: { userId: string; email: string } | null = null;

    if (isEmailChanging) {
      // SECURITY: Active platform accounts own their login email globally across tenants.
      if (currentStatus === 'active') {
        throw new ValidationError(
          'Active team members must update their login email from their own account settings.',
          { email: 'Cannot modify the login email of an active user account.' },
        );
      }

      if (requestedEmail !== null && requestedEmail !== undefined) {
        targetExistingUser = await this.identityPort.findUserByEmail(requestedEmail);
        if (targetExistingUser && targetExistingUser.userId !== currentUserId) {
          const conflictingMember = await this.businessRepository.findBusinessMemberByUserId(
            params.businessId,
            targetExistingUser.userId,
          );
          if (conflictingMember && conflictingMember.id !== member.id) {
            throw new ConflictError(
              'A team member with this email address already exists in this business.',
            );
          }
        }

        if (this.businessRepository.findBusinessMemberByInvitedEmail) {
          const conflictingInvite = await this.businessRepository.findBusinessMemberByInvitedEmail(
            params.businessId,
            requestedEmail,
          );
          if (conflictingInvite && conflictingInvite.id !== member.id) {
            throw new ConflictError(
              'A team member with this email address already exists in this business.',
            );
          }
        }
      }
    }

    // 2. Apply validated mutations
    if (pendingRoleUpdate) {
      currentRoleId = pendingRoleUpdate.roleId;
      currentRoleName = pendingRoleUpdate.roleName;
      await this.businessRepository.updateBusinessMemberOnboarding({
        businessId: params.businessId,
        memberId: member.id,
        roleId: currentRoleId,
      });
    }

    if (isEmailChanging) {
      if (requestedEmail === null || requestedEmail === undefined) {
        // Downgrade unaccepted invite back to schedule-only
        await this.identityPort.invalidateInvitationsForBusiness(params.businessId, member.id);
        currentUserId = null;
        currentEmail = null;
        currentStatus = 'schedule_only';
        await this.businessRepository.updateBusinessMemberOnboarding({
          businessId: params.businessId,
          memberId: member.id,
          userId: null,
          invitedEmail: null,
          status: 'schedule_only',
        });
      } else {
        // Upgrade schedule-only -> invited OR change unaccepted invite email
        await this.identityPort.invalidateInvitationsForBusiness(params.businessId, member.id);

        currentUserId = targetExistingUser?.userId ?? null;
        currentEmail = targetExistingUser?.email ?? requestedEmail;
        currentStatus = 'invited';

        await this.businessRepository.updateBusinessMemberOnboarding({
          businessId: params.businessId,
          memberId: member.id,
          userId: currentUserId,
          invitedEmail: currentEmail,
          status: 'invited',
        });
        shouldSendInvite = true;
      }
    }

    if (shouldSendInvite && currentEmail) {
      try {
        await this.identityPort.issueAndSendInvitation({
          userId: currentUserId,
          toEmail: currentEmail,
          inviteeName: params.inviteeName,
          businessId: params.businessId,
          businessName: business.name,
          businessMemberId: member.id,
          roleId: currentRoleId,
          roleName: currentRoleName,
        });
      } catch (err) {
        console.warn('[BusinessStaffOnboardingService] Failed to send invitation email:', err);
      }
    }

    return {
      email: currentEmail,
      invitationStatus: currentStatus,
      roleId: currentRoleId,
      roleName: currentRoleName,
    };
  }

  async revokePendingInvitation(businessId: string, businessMemberId: string): Promise<void> {
    if (
      !this.businessRepository.findBusinessMemberById ||
      !this.businessRepository.updateBusinessMemberOnboarding
    ) {
      return;
    }

    const member = await this.businessRepository.findBusinessMemberById(
      businessId,
      businessMemberId,
    );
    if (!member) return;

    if (member.status === 'active') {
      throw new ConflictError(
        'Cannot cancel invitation for a team member who has already accepted and activated their account.',
      );
    }

    await this.identityPort.invalidateInvitationsForBusiness(businessId, member.id);

    if (member.status === 'invited') {
      await this.businessRepository.updateBusinessMemberOnboarding({
        businessId,
        memberId: member.id,
        userId: null,
        invitedEmail: null,
        status: 'schedule_only',
      });
    }
  }

  async suspendStaffAccess(businessId: string, businessMemberId: string): Promise<void> {
    if (
      !this.businessRepository.findBusinessMemberById ||
      !this.businessRepository.updateBusinessMemberOnboarding
    ) {
      return;
    }

    const member = await this.businessRepository.findBusinessMemberById(
      businessId,
      businessMemberId,
    );
    if (!member) return;

    await this.identityPort.invalidateInvitationsForBusiness(businessId, member.id);

    if (member.status === 'invited') {
      await this.businessRepository.updateBusinessMemberOnboarding({
        businessId,
        memberId: member.id,
        userId: null,
        invitedEmail: null,
        status: 'schedule_only',
      });
    } else {
      await this.businessRepository.updateBusinessMemberOnboarding({
        businessId,
        memberId: member.id,
        status: 'schedule_only',
      });
    }
  }

  async restoreStaffAccess(businessId: string, businessMemberId: string): Promise<void> {
    if (
      !this.businessRepository.findBusinessMemberById ||
      !this.businessRepository.updateBusinessMemberOnboarding
    ) {
      return;
    }

    const member = await this.businessRepository.findBusinessMemberById(
      businessId,
      businessMemberId,
    );
    if (!member || !member.userId || member.invitedEmail) return;

    const emailMap = await this.identityPort.getUserEmailsByIds([member.userId]);
    const email = emailMap.get(member.userId) ?? null;

    if (email) {
      await this.businessRepository.updateBusinessMemberOnboarding({
        businessId,
        memberId: member.id,
        status: 'active',
      });
    }
  }

  async activateInvitedMember(
    businessId: string,
    businessMemberId: string,
    expectedUserId: string,
  ): Promise<void> {
    if (
      !this.businessRepository.findBusinessMemberById ||
      !this.businessRepository.updateBusinessMemberOnboarding
    ) {
      throw new Error('BusinessRepository does not implement staff onboarding methods.');
    }

    const member = await this.businessRepository.findBusinessMemberById(
      businessId,
      businessMemberId,
    );
    if (!member) {
      throw new ResourceNotFoundError('This workspace invitation is no longer valid.');
    }

    if (member.userId !== null && member.userId !== expectedUserId) {
      throw new ForbiddenError('This workspace invitation is no longer assigned to this account.');
    }

    if (member.status === 'schedule_only') {
      throw new ForbiddenError('This workspace invitation has been revoked by the business.');
    }

    if (member.status === 'active') {
      return;
    }

    if (this.businessRepository.findBusinessMemberByUserId) {
      const existingForUser = await this.businessRepository.findBusinessMemberByUserId(
        businessId,
        expectedUserId,
      );
      if (existingForUser && existingForUser.id !== member.id) {
        throw new ConflictError('This user is already a member of this business.');
      }
    }

    await this.businessRepository.updateBusinessMemberOnboarding({
      businessId,
      memberId: businessMemberId,
      userId: expectedUserId,
      invitedEmail: null,
      status: 'active',
      joinedAt: new Date(),
    });
  }

  async getMembersAccessMetadata(
    businessId: string,
    businessMemberIds: string[],
  ): Promise<Map<string, StaffMemberAccessMetadata>> {
    const result = new Map<string, StaffMemberAccessMetadata>();
    if (businessMemberIds.length === 0 || !this.businessRepository.findBusinessMembersByIds) {
      return result;
    }

    const members = await this.businessRepository.findBusinessMembersByIds(
      businessId,
      businessMemberIds,
    );
    if (members.length === 0) return result;

    const linkedUserIds = members.map((m) => m.userId).filter((id): id is string => id !== null);
    const emailMap = await this.identityPort.getUserEmailsByIds(linkedUserIds);

    for (const member of members) {
      const userEmail = member.userId ? (emailMap.get(member.userId) ?? null) : null;
      const resolvedEmail =
        member.status === 'schedule_only' ? null : (userEmail ?? member.invitedEmail ?? null);
      result.set(member.id, {
        email: resolvedEmail,
        invitationStatus: member.status,
        roleId: member.roleId,
        roleName: member.roleName,
      });
    }

    return result;
  }

  async getOwnerStaffBootstrap(
    businessId: string,
  ): Promise<{ businessMemberId: string; displayName: string } | null> {
    if (!this.businessRepository.findOwnerBusinessMember) {
      return null;
    }

    const ownerMember = await this.businessRepository.findOwnerBusinessMember(businessId);
    if (!ownerMember) {
      return null;
    }

    const profile = this.identityPort.getUserProfileById
      ? await this.identityPort.getUserProfileById(ownerMember.userId)
      : null;

    const fullName = profile ? `${profile.firstName} ${profile.lastName}`.trim() : '';

    return {
      businessMemberId: ownerMember.memberId,
      displayName: fullName || 'Salon Owner',
    };
  }
}
