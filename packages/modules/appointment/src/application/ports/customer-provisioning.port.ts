export interface ProvisionCustomerInput {
  businessId: string;
  userId?: string | null | undefined;
  firstName: string;
  lastName?: string | null | undefined;
  email?: string | null | undefined;
  phoneNumber?: string | null | undefined;
}

export interface ProvisionedCustomerResult {
  customer: { id: string };
  created: boolean;
}

/**
 * Narrow consumer port for resolving or provisioning a tenant CRM customer
 * during public marketplace booking, decoupling `@salon/appointment` from
 * `@salon/customer`'s concrete use case (M-11).
 */
export interface ICustomerProvisioningPort {
  execute(input: ProvisionCustomerInput): Promise<ProvisionedCustomerResult>;
  deleteProvisionedOrphan(businessId: string, customerId: string): Promise<boolean>;
}
