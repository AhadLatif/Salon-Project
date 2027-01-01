import { z } from '@salon/validation';
import { marketplaceCities } from '../../application/marketplace-cities.js';
import { branchRatingFields } from './public-business.schema.js';

const coordinate = (min: number, max: number) =>
  z.preprocess((value: string | number | undefined) => {
    if (value === undefined || (typeof value === 'string' && value.trim() === '')) {
      return undefined;
    }
    return Number(value);
  }, z.coerce.number().min(min).max(max).optional());

const mapBoundsQueryFields = {
  west: coordinate(-180, 180),
  south: coordinate(-90, 90),
  east: coordinate(-180, 180),
  north: coordinate(-90, 90),
};

export const searchMarketplaceQuerySchema = z
  .object({
    ...mapBoundsQueryFields,
    // Coordinates are optional; empty string values are normalized to undefined
    // prior to coercion so empty inputs do not evaluate to 0.

    lat: coordinate(-90, 90),
    lng: coordinate(-180, 180),

    // Search radius in meters (default 10 km). Ignored when coordinates are omitted.
    radius: z.coerce.number().int().min(100).max(100000).default(10000),

    // Free-text query for salon or branch name matching (minimum 3 characters).
    q: z.string().trim().min(3).max(100).optional(),

    // Exact city filter to narrow results before text or spatial filtering.
    city: z.string().trim().min(1).max(100).optional(),

    // Sort strategy: 'distance' requires coordinates; defaults to 'newest' when omitted.
    sort: z.enum(['distance', 'newest']).optional(),

    // Pagination boundaries to safeguard query performance.
    page: z.coerce.number().int().min(1).max(10).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .refine((data) => (data.lat === undefined) === (data.lng === undefined), {
    message: "'lat' and 'lng' must be provided together.",
    path: ['lat'],
  })
  .refine(
    (data) => data.sort !== 'distance' || (data.lat !== undefined && data.lng !== undefined),
    {
      message: "sort='distance' requires 'lat' and 'lng'.",
      path: ['sort'],
    },
  )
  .superRefine(({ west, south, east, north, lat, lng, city }, ctx) => {
    if ([west, south, east, north].every((edge) => edge === undefined)) return;
    if (
      west === undefined ||
      south === undefined ||
      east === undefined ||
      north === undefined ||
      west >= east ||
      south >= north ||
      east - west > 2 ||
      north - south > 2 ||
      lat !== undefined ||
      lng !== undefined ||
      (city !== undefined && !marketplaceCities.some(({ id }) => id === city.toLowerCase()))
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['west'],
        message:
          'Map search requires four ordered bounds spanning at most 2 degrees, without a radius origin. If provided, the city must be supported.',
      });
    }
  })
  .transform(({ west, south, east, north, ...query }) => ({
    ...query,
    ...(west !== undefined && south !== undefined && east !== undefined && north !== undefined
      ? { viewport: { west, south, east, north } }
      : {}),
  }));

// Serialized coordinates are formatted as decimal strings matching numeric(9,6) database columns.
export const searchItemSchema = z.object({
  ...branchRatingFields,
  businessId: z.uuid(),
  businessName: z.string(),
  businessSlug: z.string(),
  logoUrl: z.string().nullable(),
  branchId: z.uuid(),
  branchName: z.string(),
  coverImageUrl: z.string().nullable(),
  city: z.string(),
  addressLine1: z.string(),
  latitude: z.string().nullable(),
  longitude: z.string().nullable(),
  distanceMeters: z.number().nullable(),
});

export type SearchItem = z.infer<typeof searchItemSchema>;
