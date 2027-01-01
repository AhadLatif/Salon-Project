import { type Database, reviews } from '@salon/database';
import { and, avg, count, eq, inArray } from 'drizzle-orm';
import type { BranchRating } from '../../application/ports/marketplace-query.port.js';

// Only batch branches from the current published page. Branch IDs are globally unique.
export async function loadBranchRatings(
  db: Pick<Database, 'select'>,
  businessIds: string[],
  branchIds: string[],
) {
  const ratings = new Map<string, BranchRating>();
  if (!businessIds.length || !branchIds.length) return ratings;
  const rows = await db
    .select({
      branchId: reviews.branchId,
      reviewCount: count(),
      averageRating: avg(reviews.rating),
    })
    .from(reviews)
    .where(
      and(
        inArray(reviews.businessId, businessIds),
        inArray(reviews.branchId, branchIds),
        eq(reviews.isHidden, false),
      ),
    )
    .groupBy(reviews.businessId, reviews.branchId);
  for (const row of rows) {
    ratings.set(row.branchId, {
      reviewCount: row.reviewCount,
      averageRating:
        row.averageRating == null ? null : Math.round(Number(row.averageRating) * 100) / 100,
    });
  }
  return ratings;
}
