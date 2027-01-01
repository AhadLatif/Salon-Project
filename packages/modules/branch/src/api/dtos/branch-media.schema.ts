import { z } from '@salon/validation';

export const branchMediaPurposeSchema = z.enum(['cover_image', 'gallery_image']);

export const attachBranchMediaSchema = z
  .object({
    mediaFileId: z.uuid('mediaFileId must be a valid UUID'),
    purpose: branchMediaPurposeSchema.default('gallery_image'),
    sortOrder: z.number().int().min(0).optional(),
    isPrimary: z.boolean().default(false),
  })
  .openapi('AttachBranchMediaDto');

export const reorderBranchMediaItemSchema = z.object({
  mediaFileId: z.uuid('mediaFileId must be a valid UUID'),
  purpose: branchMediaPurposeSchema.optional(),
  sortOrder: z.number().int().min(0),
  isPrimary: z.boolean(),
});

export const reorderBranchMediaSchema = z
  .object({
    items: z
      .array(reorderBranchMediaItemSchema)
      .min(1, 'At least one media item is required')
      .max(20, 'A branch can have at most 20 media items'),
  })
  .openapi('ReorderBranchMediaDto');

export const branchMediaResponseSchema = z
  .object({
    businessId: z.uuid(),
    branchId: z.uuid(),
    mediaFileId: z.uuid(),
    purpose: branchMediaPurposeSchema,
    sortOrder: z.number().int().min(0),
    isPrimary: z.boolean(),
    url: z.string(),
    mimeType: z.string(),
    fileSizeBytes: z.number().int().positive(),
    createdAt: z.date(),
    updatedAt: z.date(),
  })
  .openapi('BranchMedia');

export const detachBranchMediaResponseSchema = z
  .object({
    branchId: z.uuid(),
    mediaFileId: z.uuid(),
    detached: z.literal(true),
  })
  .openapi('DetachBranchMediaResponse');

export type AttachBranchMediaDto = z.infer<typeof attachBranchMediaSchema>;
export type ReorderBranchMediaDto = z.infer<typeof reorderBranchMediaSchema>;
