import { z } from 'zod';

export const staffFormSchema = z.object({
  displayName: z.string().trim().min(1, 'Name is required').max(200),
  jobTitle: z.string().trim().max(100).optional(),
  email: z.union([z.literal(''), z.string().trim().email('Invalid email address')]).optional(),
  employmentType: z.enum(['full_time', 'part_time', 'contractor']),
  hireDate: z.string().optional(),
  biography: z.string().max(2000).optional(),
  excludeFromAutoAssignment: z.boolean(),
  calendarColor: z.string().optional(),
  // Role for new staff members (not needed for editing)
  roleId: z.string().uuid().optional(),
});

export type StaffFormValues = z.infer<typeof staffFormSchema>;
export type StaffProfileFormValues = StaffFormValues;

export const DEFAULT_STAFF_VALUES: StaffFormValues = {
  displayName: '',
  jobTitle: '',
  email: '',
  employmentType: 'full_time',
  hireDate: '',
  biography: '',
  excludeFromAutoAssignment: false,
  calendarColor: 'service-1',
};
