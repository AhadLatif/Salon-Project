import { z } from '@salon/validation';

export const publicOpeningHourSchema = z.object({
  id: z.uuid(),
  branchId: z.uuid(),
  dayOfWeek: z.number().int(),
  isClosed: z.boolean(),
  opensAt: z.string().nullable(),
  closesAt: z.string().nullable(),
});

export const publicServiceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  durationMinutes: z.number().int(),
  defaultPrice: z.string(),
  categoryId: z.uuid().nullable(),
  categoryName: z.string().nullable(),
});

export const publicStaffSchema = z.object({
  id: z.uuid(),
  displayName: z.string(),
  jobTitle: z.string().nullable(),
  biography: z.string().nullable(),
});

export const publicBranchSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  addressLine1: z.string(),
  addressLine2: z.string().nullable(),
  city: z.string(),
  state: z.string().nullable(),
  postalCode: z.string().nullable(),
  countryCode: z.string(),
  latitude: z.string().nullable(),
  longitude: z.string().nullable(),
  timezone: z.string(),
  currency: z.string(),
  openingHours: z.array(publicOpeningHourSchema).optional(),
});

export const publicBusinessProfileSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  socialLinks: z.record(z.string(), z.string()).nullable(),
  branches: z.array(publicBranchSchema),
  services: z.array(publicServiceSchema).optional(),
  staff: z.array(publicStaffSchema).optional(),
});

export const businessSlugParamsSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, 'Business slug is required')
    .max(100, 'Business slug is too long')
    .regex(/^[a-z0-9-]+$/, 'Invalid business slug format'),
});

// Query params for public business browsing with a hard cap of 50 per page and 10,000 max offset
export const businessListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(10000, 'Offset cannot exceed 10000').default(0),
});

export type BusinessSlugParams = z.infer<typeof businessSlugParamsSchema>;
export type BusinessListQuery = z.infer<typeof businessListQuerySchema>;
