import { ResourceNotFoundError } from '@salon/shared';
import type { IBusinessMediaPort } from '../ports/business-media.port.js';
import type { IBusinessRepository } from '../ports/business-repository.port.js';
import { type BusinessWithLogo, resolveBusinessLogo } from './set-business-logo.use-case.js';

/**
 * Loads a business tenant profile by its unique ID, enriched with its brand logo if set.
 * Throws ResourceNotFoundError if the ID does not match any existing salon business.
 */
export class GetBusinessByIdUseCase {
  constructor(
    private readonly businessRepository: IBusinessRepository,
    private readonly mediaPort?: IBusinessMediaPort,
  ) {}

  async execute(businessId: string): Promise<BusinessWithLogo> {
    const business = await this.businessRepository.findById(businessId);
    if (!business) {
      throw new ResourceNotFoundError('Business not found.');
    }

    const logo = await resolveBusinessLogo(business.id, this.businessRepository, this.mediaPort);
    return {
      ...business,
      ...logo,
    };
  }
}
