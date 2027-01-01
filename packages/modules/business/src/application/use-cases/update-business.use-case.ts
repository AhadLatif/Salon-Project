import { ResourceNotFoundError } from '@salon/shared';
import type { IBusinessMediaPort } from '../ports/business-media.port.js';
import type { IBusinessRepository, UpdateBusinessData } from '../ports/business-repository.port.js';
import { type BusinessWithLogo, resolveBusinessLogo } from './set-business-logo.use-case.js';

/**
 * Updates mutable salon profile fields (name, description, contact details, social links).
 * Fails with ResourceNotFoundError if the target business ID doesn't exist.
 */
export class UpdateBusinessUseCase {
  constructor(
    private readonly businessRepository: IBusinessRepository,
    private readonly mediaPort?: IBusinessMediaPort,
  ) {}

  async execute(businessId: string, data: UpdateBusinessData): Promise<BusinessWithLogo> {
    const updated = await this.businessRepository.update(businessId, data);
    if (!updated) {
      throw new ResourceNotFoundError('Business not found.');
    }

    const logo = await resolveBusinessLogo(updated.id, this.businessRepository, this.mediaPort);
    return {
      ...updated,
      ...logo,
    };
  }
}
