import { ResourceNotFoundError } from '@salon/shared';
import type { CustomerNoteEntity } from '../../domain/entities/customer-note.entity.js';
import type {
  ICustomerNoteRepository,
  ICustomerRepository,
} from '../ports/customer-repository.port.js';

/**
 * Loads the chronological history of internal staff notes for a customer profile.
 * Verifies tenant ownership first to protect private client notes from cross-tenant leaks.
 */
export class GetCustomerNotesUseCase {
  constructor(
    private readonly customerRepository: ICustomerRepository,
    private readonly customerNoteRepository: ICustomerNoteRepository,
  ) {}

  async execute(businessId: string, customerId: string): Promise<CustomerNoteEntity[]> {
    const customer = await this.customerRepository.findById(businessId, customerId);
    if (!customer) {
      throw new ResourceNotFoundError('Customer not found in this business');
    }

    return this.customerNoteRepository.findAllByCustomerId(businessId, customerId);
  }
}
