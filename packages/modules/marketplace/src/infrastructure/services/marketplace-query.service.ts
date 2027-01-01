import {
  branches,
  branchServices,
  businesses,
  type Database,
  openingHours,
  serviceCategories,
  services,
  staffMembers,
} from '@salon/database';
import type { SQL } from 'drizzle-orm';
import { and, asc, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { marketplaceCities } from '../../application/marketplace-cities.js';
import type { IMarketplaceMediaUrlResolver } from '../../application/ports/marketplace-media-url.port.js';
import type {
  IMarketplaceQueryService,
  PublicBusinessProfileDto,
  SearchItemDto,
  SearchMarketplaceQuery,
} from '../../application/ports/marketplace-query.port.js';
import { loadBranchRatings } from '../repositories/branch-ratings.repository.js';
import {
  loadMarketplaceProfileVisuals,
  loadMarketplaceSearchVisuals,
} from '../repositories/marketplace-media.repository.js';

/**
 * Runtime type guard for JSONB `social_links` columns (DECISION-008: zero raw casts).
 */
export function parseSocialLinks(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  const parsed: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === 'string') {
      parsed[key] = entry;
    }
  }

  return parsed;
}

/**
 * Escapes LIKE/ILIKE special characters (`%`, `_`) and the escape character (`!`)
 * so user search terms are matched as exact literals rather than wildcards.
 */
function escapeLike(value: string): string {
  return value.replace(/!/g, '!!').replace(/[%_]/g, (ch) => `!${ch}`);
}

export class MarketplaceQueryService implements IMarketplaceQueryService {
  private static readonly TRIGRAM_SIMILARITY_THRESHOLD = 0.2;

  constructor(
    private readonly database: Database,
    private readonly mediaUrlResolver?: IMarketplaceMediaUrlResolver,
  ) {}

  async getBusinessProfileBySlug(slug: string): Promise<PublicBusinessProfileDto | null> {
    // Find the active, published business by slug.
    const businessRow = await this.database.query.businesses.findFirst({
      where: and(
        eq(businesses.slug, slug),
        eq(businesses.status, 'active'),
        eq(businesses.isPublished, true),
      ),
    });

    if (!businessRow) return null;

    const hydrated = await this.hydrateBusinessProfiles([businessRow]);
    return hydrated[0] ?? null;
  }

  async listBusinesses(
    limit: number,
    offset: number,
  ): Promise<{ items: PublicBusinessProfileDto[]; total: number }> {
    // Count total published businesses matching the criteria.
    const [countResult] = await this.database
      .select({ count: sql<number>`cast(count(${businesses.id}) as integer)` })
      .from(businesses)
      .where(and(eq(businesses.status, 'active'), eq(businesses.isPublished, true)));

    const total = countResult?.count ?? 0;

    if (total === 0) {
      return { items: [], total: 0 };
    }

    // Fetch the paginated page of businesses with deterministic ordering.
    const paginatedBusinesses = await this.database.query.businesses.findMany({
      where: and(eq(businesses.status, 'active'), eq(businesses.isPublished, true)),
      limit,
      offset,
      orderBy: [desc(businesses.createdAt), desc(businesses.id)],
    });

    const items = await this.hydrateBusinessProfiles(paginatedBusinesses);
    return { items, total };
  }

  /**
   * Batch-hydrates published branches, opening hours, bookable services, and active staff
   * for a list of businesses without N+1 queries (DECISION-006 read-only cross-module access).
   */
  private async hydrateBusinessProfiles(
    businessRows: Array<typeof businesses.$inferSelect>,
  ): Promise<PublicBusinessProfileDto[]> {
    if (businessRows.length === 0) return [];
    const businessIds = businessRows.map((b) => b.id);

    const [branchesRows, servicesRows, staffRows] = await Promise.all([
      this.database.query.branches.findMany({
        where: and(
          inArray(branches.businessId, businessIds),
          eq(branches.status, 'active'),
          eq(branches.isPublished, true),
        ),
      }),
      this.database
        .select({
          id: services.id,
          businessId: services.businessId,
          name: services.name,
          description: services.description,
          durationMinutes: services.defaultDurationMinutes,
          defaultPrice: services.defaultPrice,
          categoryId: services.categoryId,
          categoryName: serviceCategories.name,
        })
        .from(services)
        .leftJoin(serviceCategories, eq(serviceCategories.id, services.categoryId))
        .where(
          and(
            inArray(services.businessId, businessIds),
            eq(services.isActive, true),
            eq(services.isBookable, true),
          ),
        )
        .orderBy(asc(services.name)),
      this.database
        .select({
          id: staffMembers.id,
          businessId: staffMembers.businessId,
          displayName: staffMembers.displayName,
          jobTitle: staffMembers.jobTitle,
          biography: staffMembers.biography,
          avatarMediaId: staffMembers.avatarMediaId,
        })
        .from(staffMembers)
        .where(
          and(inArray(staffMembers.businessId, businessIds), eq(staffMembers.status, 'active')),
        )
        .orderBy(asc(staffMembers.displayName)),
    ]);

    const branchIds = branchesRows.map((b) => b.id);
    const serviceIds = servicesRows.map((s) => s.id);
    const [ratings, hoursRows, visuals] = await Promise.all([
      loadBranchRatings(this.database, businessIds, branchIds),
      branchIds.length > 0
        ? await this.database
            .select({
              id: openingHours.id,
              branchId: openingHours.branchId,
              dayOfWeek: openingHours.dayOfWeek,
              isClosed: openingHours.isClosed,
              opensAt: openingHours.opensAt,
              closesAt: openingHours.closesAt,
            })
            .from(openingHours)
            .where(inArray(openingHours.branchId, branchIds))
            .orderBy(asc(openingHours.dayOfWeek))
        : [],
      loadMarketplaceProfileVisuals(
        this.database,
        {
          businessIds,
          branchIds,
          serviceIds,
          staff: staffRows.map((st) => ({
            id: st.id,
            businessId: st.businessId,
            avatarMediaId: st.avatarMediaId,
          })),
        },
        this.mediaUrlResolver,
      ),
    ]);

    return businessRows.map((businessRow) => {
      const businessBranches = branchesRows.filter((b) => b.businessId === businessRow.id);
      const businessServices = servicesRows
        .filter((s) => s.businessId === businessRow.id)
        .map((s) => {
          const serviceMediaList = visuals.mediaByServiceId.get(s.id) ?? [];
          return {
            id: s.id,
            name: s.name,
            description: s.description,
            durationMinutes: s.durationMinutes,
            defaultPrice: s.defaultPrice,
            categoryId: s.categoryId,
            categoryName: s.categoryName,
            coverImageUrl: serviceMediaList[0]?.url ?? null,
            media: serviceMediaList,
          };
        });
      const businessStaff = staffRows
        .filter((st) => st.businessId === businessRow.id)
        .map((st) => ({
          id: st.id,
          displayName: st.displayName,
          jobTitle: st.jobTitle,
          biography: st.biography,
          avatarUrl: visuals.avatarUrlByStaffId.get(st.id) ?? null,
          portfolio: visuals.portfolioByStaffId.get(st.id) ?? [],
        }));

      return {
        id: businessRow.id,
        slug: businessRow.slug,
        name: businessRow.name,
        description: businessRow.description,
        logoUrl: visuals.logosByBusinessId.get(businessRow.id) ?? null,
        socialLinks: parseSocialLinks(businessRow.socialLinks),
        branches: businessBranches.map((b) => {
          const branchGallery = visuals.galleryByBranchId.get(b.id) ?? [];
          return {
            id: b.id,
            ...(ratings.get(b.id) ?? { reviewCount: 0, averageRating: null }),
            name: b.name,
            addressLine1: b.addressLine1,
            addressLine2: b.addressLine2,
            city: b.city,
            state: b.state,
            postalCode: b.postalCode,
            countryCode: b.countryCode,
            latitude: b.latitude,
            longitude: b.longitude,
            timezone: b.timezone,
            currency: b.currency,
            coverImageUrl: branchGallery[0]?.url ?? null,
            gallery: branchGallery,
            openingHours: hoursRows.filter((h) => h.branchId === b.id),
          };
        }),
        services: businessServices,
        staff: businessStaff,
      };
    });
  }

  async search(params: SearchMarketplaceQuery): Promise<{ items: SearchItemDto[]; total: number }> {
    const { lat, lng, radius, q, city, sort, page, limit } = params;
    const hasCoords = lat !== undefined && lng !== undefined;
    const effectiveSort: 'distance' | 'newest' = sort ?? (hasCoords ? 'distance' : 'newest');
    const offset = (page - 1) * limit;

    // Only active, published businesses and branches are eligible for discovery.
    const conditions: SQL<unknown>[] = [
      eq(businesses.status, 'active'),
      eq(businesses.isPublished, true),
      eq(branches.status, 'active'),
      eq(branches.isPublished, true),
    ];

    if (hasCoords) {
      conditions.push(
        sql`${branches.location} IS NOT NULL`,
        sql`ST_DWithin(${branches.location}, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography, ${radius})`,
      );
    }

    if (params.viewport) {
      const { west, south, east, north } = params.viewport;
      conditions.push(
        sql`${branches.location} IS NOT NULL`,
        sql`ST_Intersects(${branches.location}::geometry, ST_MakeEnvelope(${west}, ${south}, ${east}, ${north}, 4326))`,
      );
    }

    if (q !== undefined) {
      // Match query term against business, branch, and bookable service catalog names using both
      // pg_trgm similarity and escaped ILIKE substring matching (M-09).
      const escapedPattern = escapeLike(q);
      const bookableServiceMatch = sql`EXISTS (
        SELECT 1
        FROM ${services}
        LEFT JOIN ${serviceCategories}
          ON ${serviceCategories.id} = ${services.categoryId}
         AND ${serviceCategories.businessId} = ${services.businessId}
        LEFT JOIN ${branchServices}
          ON ${branchServices.businessId} = ${services.businessId}
         AND ${branchServices.serviceId} = ${services.id}
         AND ${branchServices.branchId} = ${branches.id}
        WHERE ${services.businessId} = ${businesses.id}
          AND ${services.isActive} = true
          AND ${services.isBookable} = true
          AND (
            ${branchServices.isBookable} = true
            OR (
              ${branchServices.id} IS NULL
              AND NOT EXISTS (
                SELECT 1
                FROM ${branchServices} bs_any
                WHERE bs_any.business_id = ${services.businessId}
                  AND bs_any.service_id = ${services.id}
              )
            )
          )
          AND (
            ${services.name} % ${q}
            OR ${services.name} ILIKE '%' || ${escapedPattern} || '%' ESCAPE '!'
            OR ${serviceCategories.name} ILIKE '%' || ${escapedPattern} || '%' ESCAPE '!'
          )
      )`;

      const textMatch = or(
        sql`${businesses.name} % ${q}`,
        sql`${branches.name} % ${q}`,
        sql`${businesses.name} ILIKE '%' || ${escapedPattern} || '%' ESCAPE '!' `,
        sql`${branches.name} ILIKE '%' || ${escapedPattern} || '%' ESCAPE '!' `,
        bookableServiceMatch,
      );
      if (textMatch) {
        conditions.push(textMatch);
      }
    }

    function matchesMarket(market: (typeof marketplaceCities)[number]) {
      return and(
        eq(branches.countryCode, market.countryCode),
        inArray(sql`lower(${branches.city})`, [market.id, ...market.aliases]),
      );
    }

    if (city !== undefined) {
      const cityId = city.toLowerCase();
      const market = marketplaceCities.find(({ id }) => id === cityId);
      const filter = market ? matchesMarket(market) : sql`lower(${branches.city}) = ${cityId}`;
      if (filter) conditions.push(filter);
    } else if (params.viewport) {
      const supportedMarkets = or(...marketplaceCities.map(matchesMarket));
      if (supportedMarkets) conditions.push(supportedMarkets);
    }

    const whereClause = and(...conditions);

    // Calculate distance in meters when coordinates are provided; otherwise null.
    const distanceExpression = hasCoords
      ? sql<number>`ST_Distance(${branches.location}, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography)`
      : sql<null>`NULL`;

    // Execute count and page query in a transaction to share the local pg_trgm threshold
    // and maintain a consistent snapshot between count and paginated rows.
    const { rows, total } = await this.database.transaction(async (tx) => {
      // SET statements do not accept parameter placeholders in Postgres, so the constant is inlined.
      await tx.execute(
        sql.raw(
          `SET LOCAL pg_trgm.similarity_threshold = ${MarketplaceQueryService.TRIGRAM_SIMILARITY_THRESHOLD}`,
        ),
      );

      const [countRow] = await tx
        .select({ count: sql<number>`cast(count(*) as integer)` })
        .from(branches)
        .innerJoin(businesses, eq(businesses.id, branches.businessId))
        .where(whereClause);

      const totalCount = countRow?.count ?? 0;

      if (totalCount === 0) {
        return { rows: [], total: 0 };
      }

      // Include branch ID as tie-breaker to ensure stable pagination ordering.
      const orderBy =
        effectiveSort === 'distance'
          ? [sql`${distanceExpression} asc`, asc(branches.id)]
          : [desc(businesses.createdAt), asc(branches.id)];

      const pageRows = await tx
        .select({
          businessId: businesses.id,
          businessName: businesses.name,
          businessSlug: businesses.slug,
          branchId: branches.id,
          branchName: branches.name,
          city: branches.city,
          addressLine1: branches.addressLine1,
          latitude: branches.latitude,
          longitude: branches.longitude,
          distanceMeters: distanceExpression,
        })
        .from(branches)
        .innerJoin(businesses, eq(businesses.id, branches.businessId))
        .where(whereClause)
        .orderBy(...orderBy)
        .limit(limit)
        .offset(offset);

      return { rows: pageRows, total: totalCount };
    });

    if (rows.length === 0) {
      return { items: [], total };
    }

    // Hydrate branch ratings and public visuals on the connection pool outside `tx` so
    // parallel batch queries never contend on a single transactional pg.PoolClient.
    const rowBusinessIds = rows.map((row) => row.businessId);
    const rowBranchIds = rows.map((row) => row.branchId);
    const [ratings, visuals] = await Promise.all([
      loadBranchRatings(this.database, rowBusinessIds, rowBranchIds),
      loadMarketplaceSearchVisuals(
        this.database,
        rowBusinessIds,
        rowBranchIds,
        this.mediaUrlResolver,
      ),
    ]);

    const items: SearchItemDto[] = rows.map((row) => ({
      businessId: row.businessId,
      businessName: row.businessName,
      businessSlug: row.businessSlug,
      logoUrl: visuals.logosByBusinessId.get(row.businessId) ?? null,
      branchId: row.branchId,
      ...(ratings.get(row.branchId) ?? { reviewCount: 0, averageRating: null }),
      branchName: row.branchName,
      coverImageUrl: visuals.coverImageByBranchId.get(row.branchId) ?? null,
      city: row.city,
      addressLine1: row.addressLine1,
      latitude: row.latitude,
      longitude: row.longitude,
      distanceMeters: row.distanceMeters,
    }));

    return { items, total };
  }

  async isBranchPubliclyBookable(businessId: string, branchId: string): Promise<boolean> {
    const rows = await this.database
      .select({ branchId: branches.id })
      .from(branches)
      .innerJoin(businesses, eq(businesses.id, branches.businessId))
      .where(
        and(
          eq(businesses.id, businessId),
          eq(businesses.status, 'active'),
          eq(businesses.isPublished, true),
          eq(branches.id, branchId),
          eq(branches.status, 'active'),
          eq(branches.isPublished, true),
        ),
      )
      .limit(1);

    return rows.length > 0;
  }

  async getBranchSummariesByIds(branchIds: string[]) {
    if (branchIds.length === 0) return [];
    return this.database
      .select({
        branchId: branches.id,
        branchName: branches.name,
        city: branches.city,
        addressLine1: branches.addressLine1,
        businessId: businesses.id,
        businessName: businesses.name,
        businessSlug: businesses.slug,
      })
      .from(branches)
      .innerJoin(businesses, eq(businesses.id, branches.businessId))
      .where(inArray(branches.id, branchIds));
  }
}
