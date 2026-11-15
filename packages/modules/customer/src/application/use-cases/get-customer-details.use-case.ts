import { ResourceNotFoundError } from '@salon/shared';
import type { CustomerWithTagsEntity } from '../../domain/entities/customer.entity.js';
import type { ICustomerRepository } from '../ports/customer-repository.port.js';

/**
 * Loads a customer's profile along with all their assigned CRM tags.
 * Gives staff immediate context (VIP status, preferences) before appointments.
 */
export class GetCustomerDetailsUseCase {
  constructor(private readonly customerRepository: ICustomerRepository) {}

  async execute(businessId: string, customerId: string): Promise<CustomerWithTagsEntity> {
    const customer = await this.customerRepository.findDetailsById(businessId, customerId);
    if (!customer) {
      throw new ResourceNotFoundError('Customer not found in this business');
    }

    return customer;
  }
}
