import { ResourceNotFoundError } from '@salon/shared';
import type { ICustomerTagRepository } from '../ports/customer-repository.port.js';

/**
 * Deletes a customer tag from the salon catalog.
 * Database foreign keys cascade automatically to detach this tag from any
 * customers who had it assigned.
 */
export class DeleteCustomerTagUseCase {
  constructor(private readonly customerTagRepository: ICustomerTagRepository) {}

  async execute(businessId: string, tagId: string): Promise<boolean> {
    const deleted = await this.customerTagRepository.delete(businessId, tagId);
    if (!deleted) {
      throw new ResourceNotFoundError('Customer tag not found in this business');
    }

    return true;
  }
}
