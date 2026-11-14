import type {
  IPaymentRepository,
  PaymentFilters,
  PaymentListResult,
} from '../ports/payment-repository.port.js';

/**
 * Lists payment transactions for a salon tenant with pagination and date filters.
 * Feeds the salon register and daily revenue reports.
 */
export class ListPaymentsUseCase {
  constructor(private readonly paymentRepository: IPaymentRepository) {}

  async execute(businessId: string, filters: PaymentFilters): Promise<PaymentListResult> {
    return await this.paymentRepository.findAll(businessId, filters);
  }
}
