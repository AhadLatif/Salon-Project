import {
  branchMedia,
  businessMedia,
  type Database,
  mediaFiles,
  serviceMedia,
  staffPortfolio,
} from '@salon/database';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import type { IMarketplaceMediaUrlResolver } from '../../application/ports/marketplace-media-url.port.js';
import type {
  PublicBranchMediaDto,
  PublicServiceMediaDto,
  PublicStaffPortfolioItemDto,
} from '../../application/ports/marketplace-query.port.js';

export interface MarketplaceSearchVisuals {
  logosByBusinessId: Map<string, string>;
  coverImageByBranchId: Map<string, string>;
}

export interface MarketplaceProfileVisuals {
  logosByBusinessId: Map<string, string>;
  galleryByBranchId: Map<string, PublicBranchMediaDto[]>;
  mediaByServiceId: Map<string, PublicServiceMediaDto[]>;
  avatarUrlByStaffId: Map<string, string>;
  portfolioByStaffId: Map<string, PublicStaffPortfolioItemDto[]>;
}

export interface StaffAvatarLookupInput {
  id: string;
  businessId: string;
  avatarMediaId: string | null;
}

/**
 * Batch-loads public salon logo and primary branch cover URLs for Marketplace search cards
 * (DECISION-006 read-only cross-module access, restricted strictly to `media_files.status = 'available'`).
 */
export async function loadMarketplaceSearchVisuals(
  db: Pick<Database, 'select'>,
  businessIds: string[],
  branchIds: string[],
  mediaUrlResolver?: IMarketplaceMediaUrlResolver,
): Promise<MarketplaceSearchVisuals> {
  const logosByBusinessId = new Map<string, string>();
  const coverImageByBranchId = new Map<string, string>();

  if (!mediaUrlResolver || businessIds.length === 0 || branchIds.length === 0) {
    return { logosByBusinessId, coverImageByBranchId };
  }

  const uniqueBusinessIds = Array.from(new Set(businessIds));
  const uniqueBranchIds = Array.from(new Set(branchIds));

  const [logoRows, branchMediaRows] = await Promise.all([
    db
      .select({
        businessId: businessMedia.businessId,
        storageKey: mediaFiles.storageKey,
      })
      .from(businessMedia)
      .innerJoin(
        mediaFiles,
        and(
          eq(mediaFiles.businessId, businessMedia.businessId),
          eq(mediaFiles.id, businessMedia.mediaFileId),
          eq(mediaFiles.status, 'available'),
        ),
      )
      .where(
        and(
          inArray(businessMedia.businessId, uniqueBusinessIds),
          eq(businessMedia.purpose, 'logo'),
        ),
      ),
    db
      .select({
        branchId: branchMedia.branchId,
        storageKey: mediaFiles.storageKey,
      })
      .from(branchMedia)
      .innerJoin(
        mediaFiles,
        and(
          eq(mediaFiles.businessId, branchMedia.businessId),
          eq(mediaFiles.id, branchMedia.mediaFileId),
          eq(mediaFiles.status, 'available'),
        ),
      )
      .where(
        and(
          inArray(branchMedia.businessId, uniqueBusinessIds),
          inArray(branchMedia.branchId, uniqueBranchIds),
        ),
      )
      .orderBy(desc(branchMedia.isPrimary), asc(branchMedia.sortOrder), asc(branchMedia.createdAt)),
  ]);

  for (const row of logoRows) {
    logosByBusinessId.set(row.businessId, mediaUrlResolver.resolvePublicUrl(row.storageKey));
  }

  for (const row of branchMediaRows) {
    if (!coverImageByBranchId.has(row.branchId)) {
      coverImageByBranchId.set(row.branchId, mediaUrlResolver.resolvePublicUrl(row.storageKey));
    }
  }

  return { logosByBusinessId, coverImageByBranchId };
}

/**
 * Batch-loads all public imagery for Marketplace business profiles and directory listings
 * without N+1 queries (DECISION-006 read-only cross-module access, restricted strictly to
 * `media_files.status = 'available'`).
 */
export async function loadMarketplaceProfileVisuals(
  db: Pick<Database, 'select'>,
  input: {
    businessIds: string[];
    branchIds: string[];
    serviceIds: string[];
    staff: StaffAvatarLookupInput[];
  },
  mediaUrlResolver?: IMarketplaceMediaUrlResolver,
): Promise<MarketplaceProfileVisuals> {
  const logosByBusinessId = new Map<string, string>();
  const galleryByBranchId = new Map<string, PublicBranchMediaDto[]>();
  const mediaByServiceId = new Map<string, PublicServiceMediaDto[]>();
  const avatarUrlByStaffId = new Map<string, string>();
  const portfolioByStaffId = new Map<string, PublicStaffPortfolioItemDto[]>();

  if (!mediaUrlResolver || input.businessIds.length === 0) {
    return {
      logosByBusinessId,
      galleryByBranchId,
      mediaByServiceId,
      avatarUrlByStaffId,
      portfolioByStaffId,
    };
  }

  const uniqueBusinessIds = Array.from(new Set(input.businessIds));
  const uniqueBranchIds = Array.from(new Set(input.branchIds));
  const uniqueServiceIds = Array.from(new Set(input.serviceIds));
  const uniqueStaffIds = Array.from(new Set(input.staff.map((st) => st.id)));
  const avatarMediaIds = Array.from(
    new Set(
      input.staff
        .map((st) => st.avatarMediaId)
        .filter((id): id is string => typeof id === 'string'),
    ),
  );

  const [logoRows, branchRows, serviceRows, avatarRows, portfolioRows] = await Promise.all([
    db
      .select({
        businessId: businessMedia.businessId,
        storageKey: mediaFiles.storageKey,
      })
      .from(businessMedia)
      .innerJoin(
        mediaFiles,
        and(
          eq(mediaFiles.businessId, businessMedia.businessId),
          eq(mediaFiles.id, businessMedia.mediaFileId),
          eq(mediaFiles.status, 'available'),
        ),
      )
      .where(
        and(
          inArray(businessMedia.businessId, uniqueBusinessIds),
          eq(businessMedia.purpose, 'logo'),
        ),
      ),
    uniqueBranchIds.length > 0
      ? db
          .select({
            branchId: branchMedia.branchId,
            mediaFileId: branchMedia.mediaFileId,
            purpose: branchMedia.purpose,
            sortOrder: branchMedia.sortOrder,
            isPrimary: branchMedia.isPrimary,
            storageKey: mediaFiles.storageKey,
          })
          .from(branchMedia)
          .innerJoin(
            mediaFiles,
            and(
              eq(mediaFiles.businessId, branchMedia.businessId),
              eq(mediaFiles.id, branchMedia.mediaFileId),
              eq(mediaFiles.status, 'available'),
            ),
          )
          .where(
            and(
              inArray(branchMedia.businessId, uniqueBusinessIds),
              inArray(branchMedia.branchId, uniqueBranchIds),
            ),
          )
          .orderBy(
            desc(branchMedia.isPrimary),
            asc(branchMedia.sortOrder),
            asc(branchMedia.createdAt),
          )
      : Promise.resolve([]),
    uniqueServiceIds.length > 0
      ? db
          .select({
            serviceId: serviceMedia.serviceId,
            mediaFileId: serviceMedia.mediaFileId,
            purpose: serviceMedia.purpose,
            sortOrder: serviceMedia.sortOrder,
            isPrimary: serviceMedia.isPrimary,
            storageKey: mediaFiles.storageKey,
          })
          .from(serviceMedia)
          .innerJoin(
            mediaFiles,
            and(
              eq(mediaFiles.businessId, serviceMedia.businessId),
              eq(mediaFiles.id, serviceMedia.mediaFileId),
              eq(mediaFiles.status, 'available'),
            ),
          )
          .where(
            and(
              inArray(serviceMedia.businessId, uniqueBusinessIds),
              inArray(serviceMedia.serviceId, uniqueServiceIds),
            ),
          )
          .orderBy(
            desc(serviceMedia.isPrimary),
            asc(serviceMedia.sortOrder),
            asc(serviceMedia.mediaFileId),
          )
      : Promise.resolve([]),
    avatarMediaIds.length > 0
      ? db
          .select({
            id: mediaFiles.id,
            businessId: mediaFiles.businessId,
            storageKey: mediaFiles.storageKey,
          })
          .from(mediaFiles)
          .where(
            and(
              inArray(mediaFiles.businessId, uniqueBusinessIds),
              inArray(mediaFiles.id, avatarMediaIds),
              eq(mediaFiles.status, 'available'),
            ),
          )
      : Promise.resolve([]),
    uniqueStaffIds.length > 0
      ? db
          .select({
            staffMemberId: staffPortfolio.staffMemberId,
            mediaFileId: staffPortfolio.mediaFileId,
            serviceId: staffPortfolio.serviceId,
            caption: staffPortfolio.caption,
            displayOrder: staffPortfolio.displayOrder,
            storageKey: mediaFiles.storageKey,
          })
          .from(staffPortfolio)
          .innerJoin(
            mediaFiles,
            and(
              eq(mediaFiles.businessId, staffPortfolio.businessId),
              eq(mediaFiles.id, staffPortfolio.mediaFileId),
              eq(mediaFiles.status, 'available'),
            ),
          )
          .where(
            and(
              inArray(staffPortfolio.businessId, uniqueBusinessIds),
              inArray(staffPortfolio.staffMemberId, uniqueStaffIds),
            ),
          )
          .orderBy(asc(staffPortfolio.displayOrder), asc(staffPortfolio.mediaFileId))
      : Promise.resolve([]),
  ]);

  for (const row of logoRows) {
    logosByBusinessId.set(row.businessId, mediaUrlResolver.resolvePublicUrl(row.storageKey));
  }

  for (const row of branchRows) {
    const list = galleryByBranchId.get(row.branchId) ?? [];
    list.push({
      mediaFileId: row.mediaFileId,
      purpose: row.purpose,
      sortOrder: row.sortOrder,
      isPrimary: row.isPrimary,
      url: mediaUrlResolver.resolvePublicUrl(row.storageKey),
    });
    galleryByBranchId.set(row.branchId, list);
  }

  for (const row of serviceRows) {
    const list = mediaByServiceId.get(row.serviceId) ?? [];
    list.push({
      mediaFileId: row.mediaFileId,
      purpose: row.purpose,
      sortOrder: row.sortOrder ?? 0,
      isPrimary: row.isPrimary,
      url: mediaUrlResolver.resolvePublicUrl(row.storageKey),
    });
    mediaByServiceId.set(row.serviceId, list);
  }

  const avatarKeyByTenantAndId = new Map<string, string>();
  for (const row of avatarRows) {
    if (row.businessId) {
      avatarKeyByTenantAndId.set(`${row.businessId}:${row.id}`, row.storageKey);
    }
  }
  for (const member of input.staff) {
    if (!member.avatarMediaId) continue;
    const storageKey = avatarKeyByTenantAndId.get(`${member.businessId}:${member.avatarMediaId}`);
    if (storageKey) {
      avatarUrlByStaffId.set(member.id, mediaUrlResolver.resolvePublicUrl(storageKey));
    }
  }

  for (const row of portfolioRows) {
    const list = portfolioByStaffId.get(row.staffMemberId) ?? [];
    list.push({
      mediaFileId: row.mediaFileId,
      serviceId: row.serviceId,
      caption: row.caption,
      displayOrder: row.displayOrder,
      url: mediaUrlResolver.resolvePublicUrl(row.storageKey),
    });
    portfolioByStaffId.set(row.staffMemberId, list);
  }

  return {
    logosByBusinessId,
    galleryByBranchId,
    mediaByServiceId,
    avatarUrlByStaffId,
    portfolioByStaffId,
  };
}
