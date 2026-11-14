import type {
  GetCustomersFilter,
  ICustomerRepository,
  PaginatedCustomers,
} from '../ports/customer-repository.port.js';

/**
 * Queries the salon's customer directory with pagination and filtering.
 * Supports partial text search across names, phone, and email, plus tag and status filters.
 */
export class GetCustomersUseCase {
  constructor(private readonly customerRepository: ICustomerRepository) {}

  async execute(businessId: string, filter?: GetCustomersFilter): Promise<PaginatedCustomers> {
    return this.customerRepository.findAll(businessId, filter);
  }
}
