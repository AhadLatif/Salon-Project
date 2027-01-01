import { z } from '@salon/validation';

export const addStaffPortfolioItemSchema = z.object({
  mediaFileId: z.uuid(),
  serviceId: z.uuid().nullable().optional(),
  caption: z.string().trim().max(500).nullable().optional(),
  displayOrder: z.number().int().min(0).default(0),
});

export type AddStaffPortfolioItemDto = z.infer<typeof addStaffPortfolioItemSchema>;

export const updateStaffPortfolioItemSchema = z
  .object({
    serviceId: z.uuid().nullable().optional(),
    caption: z.string().trim().max(500).nullable().optional(),
    displayOrder: z.number().int().min(0).optional(),
  })
  .refine(
    (data) =>
      data.serviceId !== undefined || data.caption !== undefined || data.displayOrder !== undefined,
    { message: 'At least one field (serviceId, caption, or displayOrder) must be provided.' },
  );

export type UpdateStaffPortfolioItemDto = z.infer<typeof updateStaffPortfolioItemSchema>;
