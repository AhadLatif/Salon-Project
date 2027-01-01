import { z } from '@salon/validation';

export const updateProfileSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, 'First name is required')
    .max(100, 'First name cannot exceed 100 characters'),
  lastName: z
    .string()
    .trim()
    .min(1, 'Last name is required')
    .max(100, 'Last name cannot exceed 100 characters'),
  phone: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{1,14}$/, 'Phone number must follow E.164 format (e.g. +447123456789)')
    .optional()
    .nullable(),
  avatarUrl: z
    .null({
      error:
        'Direct avatarUrl assignment is not supported. Use POST /api/v1/auth/me/avatar to upload an avatar or pass null to clear it.',
    })
    .optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
