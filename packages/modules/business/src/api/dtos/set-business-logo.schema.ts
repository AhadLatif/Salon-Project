import { z } from '@salon/validation';

export const setBusinessLogoSchema = z
  .object({
    mediaFileId: z.uuid('mediaFileId must be a valid UUID'),
  })
  .openapi('SetBusinessLogoDto');

export type SetBusinessLogoDto = z.infer<typeof setBusinessLogoSchema>;
