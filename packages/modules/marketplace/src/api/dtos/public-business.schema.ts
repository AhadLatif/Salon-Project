import { z } from '@salon/validation';

export const publicOpeningHourSchema = z.object({
  id: z.uuid(),
  branchId: z.uuid(),
  dayOfWeek: z.number().int(),
  isClosed: z.boolean(),
  opensAt: z.string().nullable(),
  closesAt: z.string().nullable(),
});

export const publicMediaItemSchema = z.object({
  mediaFileId: z.uuid(),
  purpose: z.enum(['cover_image', 'gallery_image']),
  sortOrder: z.number().int().min(0),
  isPrimary: z.boolean(),
  url: z.string(),
});

export const publicStaffPortfolioItemSchema = z.object({
  mediaFileId: z.uuid(),
  serviceId: z.uuid().nullable(),
  caption: z.string().nullable(),
  displayOrder: z.number().int().min(0),
  url: z.string(),
});

export const publicServiceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  durationMinutes: z.number().int(),
  defaultPrice: z.string(),
  categoryId: z.uuid().nullable(),
  categoryName: z.string().nullable(),
  coverImageUrl: z.string().nullable(),
  media: z.array(publicMediaItemSchema).optional(),
});

export const publicStaffSchema = z.object({
  id: z.uuid(),
  displayName: z.string(),
  jobTitle: z.string().nullable(),
  biography: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  portfolio: z.array(publicStaffPortfolioItemSchema).optional(),
});

export const branchRatingFields = {
  reviewCount: z.number().int().min(0),
  averageRating: z.number().min(1).max(5).nullable(),
};
export const publicBranchSchema = z.object({
  ...branchRatingFields,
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
  coverImageUrl: z.string().nullable(),
  gallery: z.array(publicMediaItemSchema).optional(),
  openingHours: z.array(publicOpeningHourSchema).optional(),
});

export const publicBusinessProfileSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  logoUrl: z.string().nullable(),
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
