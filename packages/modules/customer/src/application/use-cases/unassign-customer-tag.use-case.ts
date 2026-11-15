import { ResourceNotFoundError } from '@salon/shared';
import type {
  ICustomerRepository,
  ICustomerTagRepository,
} from '../ports/customer-repository.port.js';

/**
 * Detaches a tag from a customer profile.
 * Verifies the customer belongs to this business tenant and currently holds the tag,
 * throwing ResourceNotFoundError if either condition fails.
 */
export class UnassignCustomerTagUseCase {
  constructor(
    private readonly customerRepository: ICustomerRepository,
    private readonly customerTagRepository: ICustomerTagRepository,
  ) {}

  async execute(businessId: string, customerId: string, tagId: string): Promise<boolean> {
    const customer = await this.customerRepository.findById(businessId, customerId);
    if (!customer) {
      throw new ResourceNotFoundError('Customer not found in this business');
    }

    const unassigned = await this.customerTagRepository.unassignTag(businessId, customerId, tagId);
    if (!unassigned) {
      throw new ResourceNotFoundError('Customer does not have this tag assigned');
    }

    return true;
  }
}
