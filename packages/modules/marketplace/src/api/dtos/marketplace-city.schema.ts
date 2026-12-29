import { z } from '@salon/validation';

export const marketplaceCitySchema = z
  .object({
    id: z.string(),
    name: z.string(),
    countryCode: z.string().length(2),
  })
  .openapi('MarketplaceCity');
