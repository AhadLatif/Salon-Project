import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import type { BusinessCustomerEntity } from '../../domain/entities/customer.entity.js';
import type { ICustomerRepository } from '../ports/customer-repository.port.js';

/**
 * Soft-archives a customer profile instead of hard deleting it.
 * Preserves historical booking records and receipts for financial reporting,
 * and fails if the customer is already archived.
 */
export class ArchiveCustomerUseCase {
  constructor(private readonly customerRepository: ICustomerRepository) {}

  async execute(businessId: string, customerId: string): Promise<BusinessCustomerEntity> {
    const existing = await this.customerRepository.findById(businessId, customerId);
    if (!existing) {
      throw new ResourceNotFoundError('Customer not found in this business');
    }

    if (existing.status === 'archived') {
      throw new ConflictError('Customer profile is already archived');
    }

    const archived = await this.customerRepository.archive(businessId, customerId);
    if (!archived) {
      throw new ResourceNotFoundError('Customer not found during archive');
    }

    return archived;
  }
}
