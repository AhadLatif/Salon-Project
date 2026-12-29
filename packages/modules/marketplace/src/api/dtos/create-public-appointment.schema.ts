import { z } from '@salon/validation';

// Request body for creating a public (authenticated) appointment.
// `.strict()` rejects tampered duration overrides or unknown fields at the HTTP boundary (M-02).
export const createMarketplaceAppointmentSegmentSchema = z
  .object({
    serviceId: z.uuid('Invalid service ID format'),
    staffMemberId: z.uuid('Invalid staff member ID format'),
    notes: z
      .string()
      .trim()
      .max(1000, 'Notes must not exceed 1000 characters')
      .nullable()
      .optional(),
  })
  .strict();

export const createPublicAppointmentSchema = z.object({
  businessId: z.uuid('Invalid business ID format'),
  branchId: z.uuid('Invalid branch ID format'),
  // Customer identity details provided during checkout to link or create the customer record.
  customerFirstName: z
    .string()
    .trim()
    .min(1, 'First name is required')
    .max(100, 'First name must not exceed 100 characters'),
  customerLastName: z
    .string()
    .trim()
    .max(100, 'Last name must not exceed 100 characters')
    .nullable()
    .optional(),
  customerPhoneNumber: z
    .string()
    .trim()
    .max(30, 'Phone number must not exceed 30 characters')
    .nullable()
    .optional(),
  scheduledStartAt: z.iso
    .datetime({ message: 'Must be a valid ISO 8601 date-time string' })
    .transform((val) => new Date(val)),
  segments: z
    .array(createMarketplaceAppointmentSegmentSchema)
    .min(1, 'At least one service segment is required')
    .max(5, 'Maximum of 5 services per appointment'),
});

export type CreateMarketplaceAppointmentSegmentDto = z.input<
  typeof createMarketplaceAppointmentSegmentSchema
>;
export type CreatePublicAppointmentDto = z.input<typeof createPublicAppointmentSchema>;
