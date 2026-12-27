import {
  branches,
  branchServices,
  businesses,
  db,
  serviceCategories,
  services,
} from '@salon/database';
import { truncateAllTables } from '@salon/testing';
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { searchMarketplaceQuerySchema } from '../src/api/dtos/search-marketplace.schema.js';
import type { SearchMarketplaceQuery } from '../src/application/ports/marketplace-query.port.js';
import { MarketplaceQueryService } from '../src/infrastructure/services/marketplace-query.service.js';

/**
 * Integration tests for marketplace search:
 * Validates geographic radius filtering, fuzzy trigram text matching, city filters,
 * stable pagination sorting, and active/published visibility rules.
 */

interface SeedBranchInput {
  businessName: string;
  businessSlug: string;
  branchName: string;
  city: string;
  lat: number;
  lng: number;
  businessStatus?: 'pending' | 'active' | 'suspended' | 'archived';
  businessPublished?: boolean;
  branchStatus?: 'active' | 'inactive' | 'archived';
  branchPublished?: boolean;
}

/** Mirrors the branch repository write path: longitude first, bound parameters. */
async function seedBranch(input: SeedBranchInput) {
  const [business] = await db
    .insert(businesses)
    .values({
      slug: input.businessSlug,
      name: input.businessName,
      description: 'Test salon description',
      email: `contact-${input.businessSlug}@example.com`,
      phoneNumber: '+1234567890',
      status: input.businessStatus ?? 'active',
      isPublished: input.businessPublished ?? true,
    })
    .returning();

  const [branch] = await db
    .insert(branches)
    .values({
      businessId: business.id,
      name: input.branchName,
      timezone: 'UTC',
      currency: 'USD',
      addressLine1: '1 Main St',
      city: input.city,
      countryCode: 'US',
      latitude: String(input.lat),
      longitude: String(input.lng),
      location: sql`ST_SetSRID(ST_MakePoint(${input.lng}::float8, ${input.lat}::float8), 4326)::geography`,
      status: input.branchStatus ?? 'active',
      isPublished: input.branchPublished ?? true,
    })
    .returning();

  return { business, branch };
}

function paramsFor(overrides: Partial<SearchMarketplaceQuery>): SearchMarketplaceQuery {
  return searchMarketplaceQuerySchema.parse(overrides);
}

describe('search-marketplace query schema validation', () => {
  it('applies defaults and coerces strings', () => {
    const parsed = searchMarketplaceQuerySchema.parse({ lat: '40.7128', lng: '-74.0060' });
    expect(parsed).toEqual({
      lat: 40.7128,
      lng: -74.006,
      radius: 10000,
      page: 1,
      limit: 20,
    });
  });

  it('rejects a lone coordinate', () => {
    expect(searchMarketplaceQuerySchema.safeParse({ lat: 40.7 }).success).toBe(false);
    expect(searchMarketplaceQuerySchema.safeParse({ lng: -74 }).success).toBe(false);
  });

  it('rejects out-of-range coordinates', () => {
    expect(searchMarketplaceQuerySchema.safeParse({ lat: 91, lng: 0 }).success).toBe(false);
    expect(searchMarketplaceQuerySchema.safeParse({ lat: 0, lng: 181 }).success).toBe(false);
  });

  it('rejects sort=distance when coordinates are not provided', () => {
    expect(searchMarketplaceQuerySchema.safeParse({ sort: 'distance' }).success).toBe(false);
  });

  it('enforces maximum page limit and minimum query length', () => {
    expect(searchMarketplaceQuerySchema.safeParse({ page: 10 }).success).toBe(true);
    expect(searchMarketplaceQuerySchema.safeParse({ page: 11 }).success).toBe(false);
    expect(searchMarketplaceQuerySchema.safeParse({ limit: 51 }).success).toBe(false);
    expect(searchMarketplaceQuerySchema.safeParse({ q: 'ab' }).success).toBe(false);
    expect(searchMarketplaceQuerySchema.safeParse({ q: 'sal' }).success).toBe(true);
    expect(searchMarketplaceQuerySchema.safeParse({ radius: 99 }).success).toBe(false);
    expect(searchMarketplaceQuerySchema.safeParse({ radius: 100001 }).success).toBe(false);
  });

  it('treats empty and whitespace-only coordinate strings as omitted', () => {
    // `lat=` / `lng=` must not coerce to `0` (which would create a false search
    // origin) — they are treated as absent, while a lone coordinate is still
    // rejected by the pair refine.
    expect(searchMarketplaceQuerySchema.safeParse({ lat: '', lng: '' }).success).toBe(true);
    expect(searchMarketplaceQuerySchema.safeParse({ lat: '  ', lng: '' }).success).toBe(true);
    expect(searchMarketplaceQuerySchema.safeParse({ lat: '', lng: '40.7128' }).success).toBe(false);
  });
});

describe('MarketplaceQueryService.search', () => {
  const service = new MarketplaceQueryService(db);

  beforeEach(async () => {
    await truncateAllTables(db);
  });

  it('filters by radius and orders by distance ascending', async () => {
    // Origin: New York City. ~0 m, ~1.9 km, ~15.6 km away.
    await seedBranch({
      businessName: 'Near Salon',
      businessSlug: 'near-salon',
      branchName: 'Near Branch',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
    });
    const mid = await seedBranch({
      businessName: 'Mid Salon',
      businessSlug: 'mid-salon',
      branchName: 'Mid Branch',
      city: 'New York',
      lat: 40.73,
      lng: -74.006,
    });
    await seedBranch({
      businessName: 'Far Salon',
      businessSlug: 'far-salon',
      branchName: 'Far Branch',
      city: 'New York',
      lat: 40.8528,
      lng: -74.006,
    });

    const result = await service.search(paramsFor({ lat: 40.7128, lng: -74.006, radius: 10000 }));

    expect(result.total).toBe(2);
    expect(result.items.map((i) => i.branchName)).toEqual(['Near Branch', 'Mid Branch']);
    // ST_Distance on geography returns metres; the mid branch sits ~1.9 km out.
    expect(result.items[0].distanceMeters).toBeLessThan(100);
    expect(result.items[1].distanceMeters).toBeGreaterThan(1500);
    expect(result.items[1].distanceMeters).toBeLessThan(2500);
    expect(result.items[1].branchId).toBe(mid.branch.id);

    // A wider radius pulls the far branch back in, still distance-ordered.
    const wider = await service.search(paramsFor({ lat: 40.7128, lng: -74.006, radius: 20000 }));
    expect(wider.items.map((i) => i.branchName)).toEqual([
      'Near Branch',
      'Mid Branch',
      'Far Branch',
    ]);
  });

  it('maintains deterministic tie-breaking for branches with identical distance', async () => {
    const a = await seedBranch({
      businessName: 'Twin A',
      businessSlug: 'twin-a',
      branchName: 'Twin A Branch',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
    });
    const b = await seedBranch({
      businessName: 'Twin B',
      businessSlug: 'twin-b',
      branchName: 'Twin B Branch',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
    });

    const expected = [a.branch.id, b.branch.id].sort();
    const first = await service.search(paramsFor({ lat: 40.7128, lng: -74.006 }));
    const second = await service.search(paramsFor({ lat: 40.7128, lng: -74.006 }));

    // Identical distance must resolve to the unique branch id, every time.
    expect(first.items.map((i) => i.branchId)).toEqual(expected);
    expect(second.items.map((i) => i.branchId)).toEqual(expected);
  });

  it('matches common spelling variations through trigram similarity', async () => {
    await seedBranch({
      businessName: 'Toni & Guy',
      businessSlug: 'toni-and-guy',
      branchName: 'Toni & Guy Midtown',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
    });
    await seedBranch({
      businessName: 'Completely Unrelated',
      businessSlug: 'unrelated',
      branchName: 'Unrelated Branch',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
    });

    const result = await service.search(paramsFor({ q: 'Tonny' }));

    expect(result.items).toHaveLength(1);
    expect(result.items[0].businessName).toBe('Toni & Guy');
    expect(result.items[0].businessSlug).toBe('toni-and-guy');
  });

  it('matches substrings and is case-insensitive', async () => {
    await seedBranch({
      businessName: 'Fancy Cuts',
      businessSlug: 'fancy-cuts',
      branchName: 'Fancy Cuts Downtown',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
    });

    const result = await service.search(paramsFor({ q: 'cuts' }));

    expect(result.items).toHaveLength(1);
    expect(result.items[0].businessName).toBe('Fancy Cuts');
  });

  it('filters results by city before applying text or spatial matching', async () => {
    await seedBranch({
      businessName: 'London Salon',
      businessSlug: 'london-salon',
      branchName: 'London Branch',
      city: 'London',
      lat: 40.7128,
      lng: -74.006,
    });
    await seedBranch({
      businessName: 'Paris Salon',
      businessSlug: 'paris-salon',
      branchName: 'Paris Branch',
      city: 'Paris',
      lat: 40.7128,
      lng: -74.006,
    });

    const result = await service.search(paramsFor({ city: 'London' }));

    expect(result.total).toBe(1);
    expect(result.items[0].city).toBe('London');

    // Case-insensitive city filter (M-09)
    const lowerResult = await service.search(paramsFor({ city: 'london' }));
    expect(lowerResult.total).toBe(1);
    expect(lowerResult.items[0].city).toBe('London');
  });

  it('matches bookable service catalog names without duplicating branch rows (M-09)', async () => {
    const seeded = await seedBranch({
      businessName: 'Quiet Studio',
      businessSlug: 'quiet-studio',
      branchName: 'Main Location',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
    });

    const [category] = await db
      .insert(serviceCategories)
      .values({
        businessId: seeded.business.id,
        name: 'Color & Highlights',
      })
      .returning();

    const [balayage] = await db
      .insert(services)
      .values({
        businessId: seeded.business.id,
        categoryId: category.id,
        name: 'Signature Balayage',
        defaultPrice: '180.00',
        defaultDurationMinutes: 120,
        isActive: true,
        isBookable: true,
      })
      .returning();

    const [gloss] = await db
      .insert(services)
      .values({
        businessId: seeded.business.id,
        categoryId: category.id,
        name: 'Express Balayage Gloss',
        defaultPrice: '90.00',
        defaultDurationMinutes: 60,
        isActive: true,
        isBookable: true,
      })
      .returning();

    await db.insert(branchServices).values([
      {
        businessId: seeded.business.id,
        branchId: seeded.branch.id,
        serviceId: balayage.id,
        isBookable: true,
      },
      {
        businessId: seeded.business.id,
        branchId: seeded.branch.id,
        serviceId: gloss.id,
        isBookable: true,
      },
    ]);

    for (const q of ['Balayage', 'Color & Highlights']) {
      const result = await service.search(paramsFor({ q }));
      expect(result.total).toBe(1);
      expect(result.items.map(({ branchId }) => branchId)).toEqual([seeded.branch.id]);
    }

    await db
      .update(branchServices)
      .set({ isBookable: false })
      .where(eq(branchServices.branchId, seeded.branch.id));
    expect((await service.search(paramsFor({ q: 'Color & Highlights' }))).items).toEqual([]);
  });

  it('only returns active and published businesses and branches', async () => {
    // Eligible
    await seedBranch({
      businessName: 'Eligible Salon',
      businessSlug: 'eligible-salon',
      branchName: 'Eligible Branch',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
    });
    // Unpublished business
    await seedBranch({
      businessName: 'Hidden Salon',
      businessSlug: 'hidden-salon',
      branchName: 'Hidden Branch',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
      businessPublished: false,
    });
    // Suspended business
    await seedBranch({
      businessName: 'Suspended Salon',
      businessSlug: 'suspended-salon',
      branchName: 'Suspended Branch',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
      businessStatus: 'suspended',
    });
    // Unpublished branch of a published business
    await seedBranch({
      businessName: 'Half Salon',
      businessSlug: 'half-salon',
      branchName: 'Hidden Branch',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
      branchPublished: false,
    });
    // Inactive branch
    await seedBranch({
      businessName: 'Closed Salon',
      businessSlug: 'closed-salon',
      branchName: 'Closed Branch',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
      branchStatus: 'inactive',
    });

    const result = await service.search(paramsFor({}));

    expect(result.total).toBe(1);
    expect(result.items[0].businessName).toBe('Eligible Salon');
  });

  it('paginates results accurately with consistent total counts', async () => {
    for (let i = 0; i < 5; i += 1) {
      await seedBranch({
        businessName: `Salon ${i}`,
        businessSlug: `salon-${i}`,
        branchName: `Branch ${i}`,
        city: 'New York',
        lat: 40.7128,
        lng: -74.006,
      });
    }

    const page1 = await service.search(paramsFor({ limit: 2, page: 1 }));
    const page2 = await service.search(paramsFor({ limit: 2, page: 2 }));
    const page3 = await service.search(paramsFor({ limit: 2, page: 3 }));

    expect(page1.total).toBe(5);
    expect(page1.items).toHaveLength(2);
    expect(page2.items).toHaveLength(2);
    expect(page3.items).toHaveLength(1);
    // Pages are disjoint and ordered consistently (newest sort without coordinates).
    expect([...page1.items, ...page2.items, ...page3.items].map((i) => i.branchName)).toEqual([
      'Branch 4',
      'Branch 3',
      'Branch 2',
      'Branch 1',
      'Branch 0',
    ]);
  });

  it('returns distanceMeters null without coordinates', async () => {
    await seedBranch({
      businessName: 'Solo Salon',
      businessSlug: 'solo-salon',
      branchName: 'Solo Branch',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
    });

    const result = await service.search(paramsFor({}));

    expect(result.total).toBe(1);
    expect(result.items[0].distanceMeters).toBeNull();
  });
  it('matches exact word fragments inside longer names via escaped ILIKE', async () => {
    // The trigram `%` operator compares whole strings, so `guy` cannot match
    // `Toni & Guy` (the similarity is below the 0.2 threshold). The escaped ILIKE
    // fragment `%guy%` matches the same name.
    await seedBranch({
      businessName: 'Toni & Guy',
      businessSlug: 'toni-and-guy',
      branchName: 'Toni & Guy Midtown',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
    });

    const result = await service.search(paramsFor({ q: 'guy', lat: 40.7128, lng: -74.006 }));

    expect(result.items.map((item) => item.branchName)).toEqual(['Toni & Guy Midtown']);
  });

  it('serves the radius query from the GiST spatial index using EXPLAIN verification', async () => {
    // Seed enough rows that a spatial index scan beats a business-by-business join,
    // and disable sequential scans so the plan must come from an index.
    for (let i = 0; i < 40; i += 1) {
      await seedBranch({
        businessName: `Salon ${i}`,
        businessSlug: `salon-${i}`,
        branchName: `Branch ${i}`,
        city: 'New York',
        // Spread over ~50 km so the radius predicate is selective.
        lat: 40.7128 + i * 0.01,
        lng: -74.006,
      });
    }

    const plan = await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL enable_seqscan = off`);
      const rows = await tx.execute(sql`
        EXPLAIN
        SELECT id FROM branches
        WHERE location IS NOT NULL
          AND ST_DWithin(
            location,
            ST_SetSRID(ST_MakePoint(${-74.006}, ${40.7128}), 4326)::geography,
            ${5000}
          )
      `);
      return JSON.stringify(rows.rows);
    });

    expect(plan).toContain('idx_branches_location_gist');
  });

  it('serves the text query from the trigram GIN indexes using EXPLAIN verification', async () => {
    // 40 look-alike names plus one distinctive one, then search the distinctive term:
    // the trigram index is the only sensible plan when the term is selective (as in
    // real searches), so this mirrors the service's business-side text predicate.
    for (let i = 0; i < 40; i += 1) {
      await seedBranch({
        businessName: `Salon ${i}`,
        businessSlug: `salon-${i}`,
        branchName: `Branch ${i}`,
        city: 'New York',
        lat: 40.7128 + i * 0.01,
        lng: -74.006,
      });
    }
    await seedBranch({
      businessName: 'Toni & Guy',
      businessSlug: 'toni-and-guy',
      branchName: 'Toni & Guy Midtown',
      city: 'New York',
      lat: 40.7128,
      lng: -74.006,
    });

    const plan = await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL enable_seqscan = off`);
      await tx.execute(sql.raw('SET LOCAL pg_trgm.similarity_threshold = 0.2'));
      const rows = await tx.execute(sql`
        EXPLAIN
        SELECT id FROM businesses WHERE name % 'tonny'
      `);
      return JSON.stringify(rows.rows);
    });

    expect(plan).toContain('idx_businesses_name_trgm');
  });
});
