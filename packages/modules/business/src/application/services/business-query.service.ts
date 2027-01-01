import type { IBusinessRepository } from '../ports/business-repository.port.js';

export interface IBusinessQueryService {
  isUserActiveMemberOfBusiness(businessId: string, userId: string): Promise<boolean>;
  isBusinessMemberInBusiness(businessId: string, businessMemberId: string): Promise<boolean>;
  businessExists(businessId: string): Promise<boolean>;
  isSoleOwner(businessId: string, businessMemberId: string): Promise<boolean>;
}

/**
 * Service providing cross-module business validation.
 * Encapsulates tenant membership checks and workspace isolation rules.
 */
export class BusinessQueryService implements IBusinessQueryService {
  constructor(private readonly businessRepository: IBusinessRepository) {}

  async isUserActiveMemberOfBusiness(businessId: string, userId: string): Promise<boolean> {
    return (await this.businessRepository.getMembership(userId, businessId)) !== null;
  }

  /**
   * Verifies that a business member exists and belongs to the specified business tenant.
   */
  async isBusinessMemberInBusiness(businessId: string, businessMemberId: string): Promise<boolean> {
    return await this.businessRepository.isBusinessMemberInBusiness(businessId, businessMemberId);
  }

  /**
   * Verifies that a business tenant exists.
   *
   * Delegates to the repository's purpose-built existence probe rather than loading the entire row
   * and constructing a domain entity just to answer a boolean.
   *
   * SEMANTICS: existence only — a `suspended` or `archived` business still counts as existing.
   * Callers that must refuse a non-active tenant apply that rule themselves (the customer and branch
   * validators do). Making this active-only is a product decision, and it would have to be taken
   * consistently across all three modules, so it is deliberately not assumed here.
   */
  async businessExists(businessId: string): Promise<boolean> {
    return await this.businessRepository.exists(businessId);
  }

  /**
   * Checks if the given business member is the sole active owner of the business.
   */
  async isSoleOwner(businessId: string, businessMemberId: string): Promise<boolean> {
    return await this.businessRepository.isSoleOwner(businessId, businessMemberId);
  }
}
