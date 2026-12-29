import { z } from '@salon/validation';

// Path and query parameters for public availability checks. The target service ID is
// supplied via the URL path parameter rather than query string.

export const availabilityParamsSchema = z.object({
  businessId: z.uuid('Invalid business ID format'),
  serviceId: z.uuid('Invalid service ID format'),
});

export const getAvailabilityQuerySchema = z.object({
  branchId: z.uuid('Invalid branch ID format'),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD')
    .refine((val) => {
      const parts = val.split('-').map(Number);
      const year = parts[0] ?? 0;
      const month = parts[1] ?? 0;
      const day = parts[2] ?? 0;
      const d = new Date(Date.UTC(year, month - 1, day));
      return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
    }, 'Date is not a valid calendar date (impossible day or month)'),
  staffMemberId: z.uuid('Invalid staff member ID format').optional(),
  additionalServiceIds: z
    .string()
    .max(147)
    .refine(
      (value) => z.array(z.uuid()).min(1).max(4).safeParse(value.split(',')).success,
      'Provide at most four additional service IDs, separated by commas.',
    )
    .optional(),
});

export type GetAvailabilityQueryDto = z.input<typeof getAvailabilityQuerySchema>;
