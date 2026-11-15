import { ResourceNotFoundError } from '@salon/shared';
import type { ICustomerNoteRepository } from '../ports/customer-repository.port.js';

/**
 * Permanently deletes a staff note from a customer's profile.
 * Scoped by business and customer ID so notes from other salons or clients
 * cannot be deleted by mistake or cross-tenant tampering.
 */
export class DeleteCustomerNoteUseCase {
  constructor(private readonly customerNoteRepository: ICustomerNoteRepository) {}

  async execute(businessId: string, customerId: string, noteId: string): Promise<boolean> {
    const deleted = await this.customerNoteRepository.delete(businessId, customerId, noteId);
    if (!deleted) {
      throw new ResourceNotFoundError('Customer note not found in this business');
    }

    return true;
  }
}
