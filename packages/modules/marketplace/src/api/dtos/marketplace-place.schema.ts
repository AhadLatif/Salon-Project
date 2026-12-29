import { z } from '@salon/validation';

export const marketplacePlaceQuery = z.object({
  query: z.string().trim().min(3).max(100),
  cityId: z.string().trim().min(1).max(40).optional(),
});

export const marketplacePlaceSchema = z
  .object({
    label: z.string(),
    cityId: z.string(),
    cityName: z.string(),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  })
  .openapi('MarketplacePlace');
