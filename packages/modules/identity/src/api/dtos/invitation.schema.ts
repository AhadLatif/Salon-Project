import { z } from '@salon/validation';

export const inspectInvitationQuerySchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(32, 'Invalid invitation token')
      .max(256, 'Invalid invitation token')
      .openapi({
        example: 'a3f8c2d9e1b04a7c9f2e6d8b5a1c3e7f9d0b2a4c6e8f1a3b5c7d9e0f2a4b6c8d',
        description: 'Opaque one-time invitation token from the invitation email link.',
      }),
  })
  .openapi('InspectInvitationQueryDto');

export type InspectInvitationQueryDto = z.infer<typeof inspectInvitationQuerySchema>;

export const acceptInvitationSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(32, 'Invalid invitation token')
      .max(256, 'Invalid invitation token')
      .openapi({
        example: 'a3f8c2d9e1b04a7c9f2e6d8b5a1c3e7f9d0b2a4c6e8f1a3b5c7d9e0f2a4b6c8d',
      }),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password must be at most 128 characters')
      .optional()
      .openapi({
        example: 'SecureP@ssw0rd2026',
        description:
          'Required when setting up credentials for a new account, or when accepting for an existing account without an active authenticated session.',
      }),
    firstName: z.string().trim().min(1).max(100).optional().openapi({ example: 'Sarah' }),
    lastName: z.string().trim().min(1).max(100).optional().openapi({ example: 'Jenkins' }),
    deviceName: z.string().max(100).optional().openapi({ example: 'Chrome on Linux' }),
    deviceType: z.enum(['desktop', 'mobile', 'tablet', 'unknown']).default('unknown'),
    confirmSessionSwitch: z.boolean().optional().openapi({
      example: true,
      description:
        'Must be true when an authenticated caller accepts an invitation addressed to a different user account (CHECKLIST-02 Task 2.2).',
    }),
  })
  .openapi('AcceptInvitationDto');

export type AcceptInvitationDto = z.infer<typeof acceptInvitationSchema>;
