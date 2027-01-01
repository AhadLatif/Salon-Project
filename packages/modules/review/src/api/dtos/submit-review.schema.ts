import { z } from '@salon/validation';
export const submitReviewSchema = z.strictObject({
  businessId: z.uuid(),
  appointmentId: z.uuid(),
  rating: z.number().int().min(1).max(5),
  title: z
    .string()
    .trim()
    .max(120)
    .refine((value) => !value.includes('\0'), 'Text cannot contain null characters')
    .optional(),
  comment: z
    .string()
    .trim()
    .max(2000)
    .refine((value) => !value.includes('\0'), 'Text cannot contain null characters')
    .optional(),
  isAnonymous: z.boolean().optional(),
});
