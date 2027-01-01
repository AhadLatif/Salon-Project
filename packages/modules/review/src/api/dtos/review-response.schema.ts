import { z } from '@salon/validation';
import { reviewPageQuery } from './list-public-reviews.schema.js';
export const inboxQuery = reviewPageQuery.extend({ branchId: z.uuid().optional() });
export const authorQuery = z.strictObject({ businessId: z.uuid() });
const body = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .refine((text) => !text.includes('\0'), 'Invalid reply text');
const visibility = z.enum(['private', 'public']);
export const createReplySchema = z.strictObject({
  body,
  visibility,
  responderType: z.enum(['business', 'team_member']),
});
export const editReplySchema = z
  .strictObject({
    body: body.optional(),
    visibility: visibility.optional(),
    expectedUpdatedAt: z.iso.datetime(),
  })
  .refine(
    (value) => value.body !== undefined || value.visibility !== undefined,
    'Supply reply text or visibility',
  );
