import { z } from '@salon/validation';

export const serviceMediaPurposeSchema = z.enum(['cover_image', 'gallery_image']);

export const attachServiceMediaSchema = z.object({
  mediaFileId: z.uuid(),
  purpose: serviceMediaPurposeSchema.default('gallery_image'),
  sortOrder: z.number().int().min(0).default(0),
  isPrimary: z.boolean().default(false),
});

export type AttachServiceMediaDto = z.infer<typeof attachServiceMediaSchema>;

export const reorderServiceMediaItemSchema = z.object({
  mediaFileId: z.uuid(),
  purpose: serviceMediaPurposeSchema.optional(),
  sortOrder: z.number().int().min(0),
  isPrimary: z.boolean(),
});

export const reorderServiceMediaSchema = z.object({
  items: z.array(reorderServiceMediaItemSchema).min(1).max(10),
});

export type ReorderServiceMediaDto = z.infer<typeof reorderServiceMediaSchema>;
