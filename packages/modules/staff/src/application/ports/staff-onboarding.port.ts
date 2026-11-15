export type StaffInvitationStatus = 'active' | 'invited' | 'schedule_only';

export interface StaffAccessMetadata {
  email: string | null;
  invitationStatus: StaffInvitationStatus;
  roleId: string;
  roleName: string;
}

export interface ProvisionedStaffMembershipResult {
  businessId: string;
  businessName: string;
  businessMemberId: string;
  userId: string | null;
  email: string | null;
  roleId: string;
  roleName: string;
  invitationStatus: StaffInvitationStatus;
  shouldSendInvitation: boolean;
  createdNewMember: boolean;
}

/**
 * Narrow consumer port declared by `@salon/staff` and satisfied structurally by
 * `BusinessStaffOnboardingService` (`@salon/business`), preserving strict module
 * and table boundaries (`staff` never imports `@salon/identity` or queries `users`/`business_members`).
 */
export interface IStaffOnboardingPort {
  provisionStaffMembership(input: {
    businessId: string;
    firstName: string;
    lastName: string;
    displayName: string;
    email: string | null;
    roleId: string | null;
  }): Promise<ProvisionedStaffMembershipResult>;

  rollbackProvisionedMembership(provisioned: {
    businessId: string;
    businessMemberId: string;
    createdNewMember: boolean;
  }): Promise<void>;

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
  }): Promise<StaffAccessMetadata | null>;

  revokePendingInvitation(businessId: string, businessMemberId: string): Promise<void>;

  suspendStaffAccess?(businessId: string, businessMemberId: string): Promise<void>;

  restoreStaffAccess?(businessId: string, businessMemberId: string): Promise<void>;

  getMembersAccessMetadata(
    businessId: string,
    businessMemberIds: string[],
  ): Promise<Map<string, StaffAccessMetadata>>;

  getOwnerStaffBootstrap?(
    businessId: string,
  ): Promise<{ businessMemberId: string; displayName: string } | null>;
}
