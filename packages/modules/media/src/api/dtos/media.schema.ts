import { z } from '@salon/validation';

export const mediaStatusSchema = z.enum([
  'uploading',
  'available',
  'processing',
  'failed',
  'deleted',
]);

export const mediaBusinessParamsSchema = z.object({
  businessId: z.uuid(),
});

export const mediaIdParamsSchema = z.object({
  businessId: z.uuid(),
  mediaId: z.uuid(),
});

export const listMediaQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
  status: mediaStatusSchema.optional(),
});

export const mediaFileResponseSchema = z
  .object({
    id: z.uuid(),
    businessId: z.uuid().nullable(),
    uploadedByUserId: z.uuid().nullable(),
    originalFilename: z.string(),
    mimeType: z.string(),
    fileSizeBytes: z.number().int().positive(),
    checksumSha256: z.string().length(64),
    status: mediaStatusSchema,
    url: z.url(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .openapi('MediaFile');

export const deleteMediaResponseSchema = z.object({
  id: z.uuid(),
  deleted: z.literal(true),
});
