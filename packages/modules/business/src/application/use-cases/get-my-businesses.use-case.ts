import type { IBusinessMediaPort } from '../ports/business-media.port.js';
import type { IBusinessRepository } from '../ports/business-repository.port.js';
import type { BusinessWithLogo } from './set-business-logo.use-case.js';

/**
 * Lists all businesses where the user has an active staff or owner role,
 * enriched with resolved brand logo metadata where available.
 * Powers the workspace switcher so users who manage or work across multiple salons
 * can easily choose which tenant dashboard to open.
 */
export class GetMyBusinessesUseCase {
  constructor(
    private readonly businessRepository: IBusinessRepository,
    private readonly mediaPort?: IBusinessMediaPort,
  ) {}

  async execute(userId: string): Promise<BusinessWithLogo[]> {
    const businesses = await this.businessRepository.getUserBusinesses(userId);
    if (businesses.length === 0 || !this.mediaPort) {
      return businesses.map((business) => ({
        ...business,
        logoMediaId: null,
        logoUrl: null,
      }));
    }

    const mediaPort = this.mediaPort;
    const logoMap = await this.businessRepository.findBusinessLogosByBusinessIds(
      businesses.map((business) => business.id),
    );

    return Promise.all(
      businesses.map(async (business) => {
        const logoRecord = logoMap.get(business.id);
        if (!logoRecord) {
          return {
            ...business,
            logoMediaId: null,
            logoUrl: null,
          };
        }

        const assets = await mediaPort.getTenantMediaByIds(business.id, [logoRecord.mediaFileId]);
        const asset = assets.get(logoRecord.mediaFileId);
        return {
          ...business,
          logoMediaId: asset ? asset.id : null,
          logoUrl: asset ? asset.url : null,
        };
      }),
    );
  }
}
