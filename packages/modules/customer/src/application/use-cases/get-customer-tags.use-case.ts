import type { CustomerTagEntity } from '../../domain/entities/customer-tag.entity.js';
import type { ICustomerTagRepository } from '../ports/customer-repository.port.js';

/**
 * Lists all tags created in a salon's directory (e.g., VIP, High Value, Walk-in).
 * Used by frontends to populate tag picker dropdowns and customer filter sheets.
 */
export class GetCustomerTagsUseCase {
  constructor(private readonly customerTagRepository: ICustomerTagRepository) {}

  async execute(businessId: string): Promise<CustomerTagEntity[]> {
    return this.customerTagRepository.findAll(businessId);
  }
}
