import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import type { BusinessCustomerEntity } from '../../domain/entities/customer.entity.js';
import type { ICustomerRepository, UpdateCustomerData } from '../ports/customer-repository.port.js';

/**
 * Updates mutable fields on a customer profile (name, phone, email, dateOfBirth).
 * Enforces that archived profiles cannot be edited unless restored, and rejects
 * duplicate emails within the salon when an email is provided.
 */
export class UpdateCustomerUseCase {
  constructor(private readonly customerRepository: ICustomerRepository) {}

  async execute(
    businessId: string,
    customerId: string,
    data: UpdateCustomerData,
  ): Promise<BusinessCustomerEntity> {
    const existing = await this.customerRepository.findById(businessId, customerId);
    if (!existing) {
      throw new ResourceNotFoundError('Customer not found in this business');
    }

    if (existing.status === 'archived') {
      if (data.status !== 'active') {
        throw new ConflictError(
          'Cannot update an archived customer profile without restoring its active status',
        );
      }
    }

    // Determine final merged contact state
    const targetEmail =
      data.email !== undefined
        ? data.email
          ? data.email.trim().toLowerCase()
          : null
        : existing.email;

    const targetPhone =
      data.phoneNumber !== undefined
        ? data.phoneNumber
          ? data.phoneNumber.trim()
          : null
        : existing.phoneNumber;

    // Check email uniqueness if email was modified
    if (targetEmail && targetEmail !== existing.email) {
      const emailConflict = await this.customerRepository.findByEmail(businessId, targetEmail);
      if (emailConflict && emailConflict.id !== customerId) {
        throw new ConflictError(
          'A customer with this email address already exists in this salon directory',
        );
      }
    }

    const updated = await this.customerRepository.update(businessId, customerId, {
      ...data,
      email: targetEmail,
      phoneNumber: targetPhone,
    });

    if (!updated) {
      throw new ResourceNotFoundError('Customer not found during update');
    }

    return updated;
  }
}
