import type { IBusinessMediaPort } from '../ports/business-media.port.js';
import type { IBusinessRepository } from '../ports/business-repository.port.js';
import type { BusinessLogoResult } from './set-business-logo.use-case.js';

/**
 * Detaches the brand logo from a business tenant.
 * Idempotent: returns `{ businessId, logoMediaId: null, logoUrl: null }` even if no logo was set.
 */
export class RemoveBusinessLogoUseCase {
  constructor(
    private readonly businessRepository: IBusinessRepository,
    private readonly mediaPort?: IBusinessMediaPort,
  ) {}

  async execute(businessId: string): Promise<BusinessLogoResult> {
    if (!this.mediaPort) {
      throw new Error(
        'Security/wiring misconfiguration: mediaPort is required to remove a business logo.',
      );
    }

    await this.businessRepository.deleteBusinessLogo(businessId);

    return {
      businessId,
      logoMediaId: null,
      logoUrl: null,
    };
  }
}
