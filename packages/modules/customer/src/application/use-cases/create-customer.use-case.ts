import { ConflictError } from '@salon/shared';
import type { BusinessCustomerEntity } from '../../domain/entities/customer.entity.js';
import type { CreateCustomerData, ICustomerRepository } from '../ports/customer-repository.port.js';

/**
 * Creates a customer profile for a salon.
 * Contact channels (email and phone) are optional for salon POS / walk-in clients,
 * while preventing duplicate emails within the same business when an email is provided.
 */
export class CreateCustomerUseCase {
  constructor(private readonly customerRepository: ICustomerRepository) {}

  async execute(data: CreateCustomerData): Promise<BusinessCustomerEntity> {
    const trimmedEmail = data.email ? data.email.trim().toLowerCase() : null;
    const trimmedPhone = data.phoneNumber ? data.phoneNumber.trim() : null;

    if (trimmedEmail) {
      const existing = await this.customerRepository.findByEmail(data.businessId, trimmedEmail);
      if (existing) {
        throw new ConflictError(
          'A customer with this email address already exists in this salon directory',
        );
      }
    }

    return this.customerRepository.create({
      ...data,
      email: trimmedEmail,
      phoneNumber: trimmedPhone,
    });
  }
}
