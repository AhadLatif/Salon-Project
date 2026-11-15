export interface IOwnerStaffProvisioner {
  ensureOwnerStaffProfile(businessId: string): Promise<void>;
}
