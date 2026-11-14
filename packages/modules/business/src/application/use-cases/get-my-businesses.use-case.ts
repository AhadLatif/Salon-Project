import type { BusinessEntity } from '../../domain/entities/business.entity.js';
import type { IBusinessRepository } from '../ports/business-repository.port.js';

/**
 * Lists all businesses where the user has an active staff or owner role.
 * Powers the workspace switcher so users who manage or work across multiple salons
 * can easily choose which tenant dashboard to open.
 */
export class GetMyBusinessesUseCase {
  constructor(private readonly businessRepository: IBusinessRepository) {}

  async execute(userId: string): Promise<BusinessEntity[]> {
    return this.businessRepository.getUserBusinesses(userId);
  }
}
