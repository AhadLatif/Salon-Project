import { ConflictError } from '@salon/shared';
import type { CustomerTagEntity } from '../../domain/entities/customer-tag.entity.js';
import type {
  CreateCustomerTagData,
  ICustomerTagRepository,
} from '../ports/customer-repository.port.js';

/**
 * Creates a business tag definition (name, color, description) for customer segmentation.
 * Enforces tag name uniqueness within the salon business to prevent confusing duplicates.
 */
export class CreateCustomerTagUseCase {
  constructor(private readonly customerTagRepository: ICustomerTagRepository) {}

  async execute(data: CreateCustomerTagData): Promise<CustomerTagEntity> {
    const existing = await this.customerTagRepository.findByName(data.businessId, data.name);
    if (existing) {
      throw new ConflictError(
        'A customer tag with this name already exists in this salon business',
      );
    }

    return this.customerTagRepository.create(data);
  }
}
