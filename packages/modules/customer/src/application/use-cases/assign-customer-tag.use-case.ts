import { ResourceNotFoundError } from '@salon/shared';
import type { CustomerTagAssignmentEntity } from '../../domain/entities/customer-tag.entity.js';
import type {
  ICustomerRepository,
  ICustomerTagRepository,
} from '../ports/customer-repository.port.js';

/**
 * Assigns a business tag (e.g., VIP, High Value) to a customer profile.
 * Verifies both the customer and tag belong to this salon business, and
 * safely handles duplicate assignments idempotently.
 */
export class AssignCustomerTagUseCase {
  constructor(
    private readonly customerRepository: ICustomerRepository,
    private readonly customerTagRepository: ICustomerTagRepository,
  ) {}

  async execute(
    businessId: string,
    customerId: string,
    tagId: string,
    assignedBy?: string | null,
  ): Promise<CustomerTagAssignmentEntity> {
    const customer = await this.customerRepository.findById(businessId, customerId);
    if (!customer) {
      throw new ResourceNotFoundError('Customer not found in this business');
    }

    const tag = await this.customerTagRepository.findById(businessId, tagId);
    if (!tag) {
      throw new ResourceNotFoundError('Tag not found in this business');
    }

    return this.customerTagRepository.assignTag(businessId, customerId, tagId, assignedBy);
  }
}
