/**
 * Cross-module domain port allowing `@salon/branch` to verify whether a branch has
 * active or upcoming appointments before soft-deleting (Track 7).
 */
export interface IBranchAppointmentGuardPort {
  hasActiveUpcomingAppointments(businessId: string, branchId: string): Promise<boolean>;
}
