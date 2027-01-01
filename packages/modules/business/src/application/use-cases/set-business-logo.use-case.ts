import type { BusinessEntity } from '../../domain/entities/business.entity.js';
import type { IBusinessMediaPort } from '../ports/business-media.port.js';
import type { IBusinessRepository } from '../ports/business-repository.port.js';

export interface BusinessLogoResult {
  businessId: string;
  logoMediaId: string | null;
  logoUrl: string | null;
}

export interface BusinessWithLogo extends BusinessEntity {
  logoMediaId: string | null;
  logoUrl: string | null;
}

/**
 * Resolves the brand logo media ID and public URL for a single business.
 * Falls back safely to `{ logoMediaId: null, logoUrl: null }` when `mediaPort` is not wired
 * (e.g., isolated unit tests) or when the business has no logo attached.
 */
export async function resolveBusinessLogo(
  businessId: string,
  businessRepository: IBusinessRepository,
  mediaPort?: IBusinessMediaPort,
): Promise<{ logoMediaId: string | null; logoUrl: string | null }> {
  if (!mediaPort) {
    return { logoMediaId: null, logoUrl: null };
  }

  const logoRecord = await businessRepository.findBusinessLogo(businessId);
  if (!logoRecord) {
    return { logoMediaId: null, logoUrl: null };
  }

  const assets = await mediaPort.getTenantMediaByIds(businessId, [logoRecord.mediaFileId]);
  const asset = assets.get(logoRecord.mediaFileId);
  if (!asset) {
    return { logoMediaId: null, logoUrl: null };
  }

  return {
    logoMediaId: asset.id,
    logoUrl: asset.url,
  };
}

/**
 * Attaches or replaces the brand logo for a business tenant.
 * Validates via `mediaPort` that the referenced media asset belongs to this tenant
 * and is available before upserting the `(business_id, purpose='logo')` row.
 */
export class SetBusinessLogoUseCase {
  constructor(
    private readonly businessRepository: IBusinessRepository,
    private readonly mediaPort?: IBusinessMediaPort,
  ) {}

  async execute(businessId: string, mediaFileId: string): Promise<BusinessLogoResult> {
    if (!this.mediaPort) {
      throw new Error(
        'Security/wiring misconfiguration: mediaPort is required to set a business logo.',
      );
    }

    const asset = await this.mediaPort.assertTenantMediaAvailable(businessId, mediaFileId);
    await this.businessRepository.upsertBusinessLogo(businessId, asset.id);

    return {
      businessId,
      logoMediaId: asset.id,
      logoUrl: asset.url,
    };
  }
}
