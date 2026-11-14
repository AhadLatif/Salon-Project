/**
 * Narrow cross-module consumer port used by `AcceptStaffInvitationUseCase` to transition
 * a workspace membership from `'invited'` to `'active'` without `@salon/identity`
 * importing `@salon/business` or querying `business_members` directly.
 */
export interface IInvitationMembershipActivator {
  activateInvitedMember(
    businessId: string,
    businessMemberId: string,
    expectedUserId: string,
  ): Promise<void>;
}
