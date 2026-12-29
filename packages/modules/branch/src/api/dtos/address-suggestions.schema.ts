import { z } from '@salon/validation';

export const addressSuggestionsQuery = z.object({
  query: z.string().trim().min(3).max(160),
  countryCode: z
    .string()
    .trim()
    .regex(/^[a-z]{2}$/i)
    .toUpperCase(),
  city: z.string().trim().min(1).max(100).optional(),
});

export const addressSuggestionSchema = z
  .object({
    label: z.string(),
    addressLine1: z.string(),
    city: z.string().nullable(),
    state: z.string().nullable(),
    postalCode: z.string().nullable(),
    point: z
      .object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) })
      .nullable(),
  })
  .openapi('BranchAddressSuggestion');

export const branchLocationLookupBody = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const branchLocationAddressSchema = addressSuggestionSchema
  .omit({ point: true })
  .extend({
    city: z.string(),
    countryCode: z.string().length(2),
  })
  .openapi('BranchLocationAddress');
