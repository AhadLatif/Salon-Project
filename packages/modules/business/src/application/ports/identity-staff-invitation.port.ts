export interface IIdentityStaffInvitationPort {
  findUserByEmail(email: string): Promise<{ userId: string; email: string } | null>;
  issueAndSendInvitation(input: {
    userId: string | null;
    toEmail: string;
    firstName?: string | undefined;
    lastName?: string | undefined;
    inviteeName: string;
    businessId: string;
    businessName: string;
    businessMemberId: string;
    roleId: string;
    roleName: string;
  }): Promise<{ expiresAt: Date }>;
  invalidateInvitationsForBusiness(businessId: string, businessMemberId: string): Promise<void>;
  getUserEmailsByIds(userIds: string[]): Promise<Map<string, string>>;
  getUserProfileById?(userId: string): Promise<{
    userId: string;
    email: string | null;
    firstName: string;
    lastName: string;
  } | null>;
}
