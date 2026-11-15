import type { FieldPath } from 'react-hook-form';
import { z } from 'zod';
import type { BranchOpeningHour } from '../types';

export const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const DEFAULT_HOURS: BranchOpeningHour[] = [
  { dayOfWeek: 1, isClosed: false, opensAt: '09:00', closesAt: '18:00', shiftName: null },
  { dayOfWeek: 2, isClosed: false, opensAt: '09:00', closesAt: '18:00', shiftName: null },
  { dayOfWeek: 3, isClosed: false, opensAt: '09:00', closesAt: '18:00', shiftName: null },
  { dayOfWeek: 4, isClosed: false, opensAt: '09:00', closesAt: '18:00', shiftName: null },
  { dayOfWeek: 5, isClosed: false, opensAt: '09:00', closesAt: '18:00', shiftName: null },
  { dayOfWeek: 6, isClosed: false, opensAt: '10:00', closesAt: '17:00', shiftName: null },
  { dayOfWeek: 7, isClosed: true, opensAt: null, closesAt: null, shiftName: null },
];

export const branchFormSchema = z.object({
  name: z.string().trim().min(1, 'Location name is required').max(255),
  phoneNumber: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || /^\+[1-9]\d{1,14}$/.test(val.replace(/[\s()-]/g, '')),
      'Must be a valid phone number (e.g. +1234567890)',
    ),
  email: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), 'Must be a valid email'),
  addressLine1: z.string().trim().min(1, 'Street address is required').max(255),
  addressLine2: z.string().trim().optional(),
  city: z.string().trim().min(1, 'City is required').max(100),
  state: z.string().trim().optional(),
  postalCode: z.string().trim().optional(),
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .length(2, 'Country code must be 2 uppercase letters (e.g. US, GB)'),
  timezone: z.string().trim().min(1, 'Timezone is required (e.g. America/New_York)'),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .length(3, 'Currency must be 3 uppercase letters (e.g. USD, EUR)'),
  status: z.enum(['active', 'inactive', 'archived']),
});

export type BranchFormValues = z.infer<typeof branchFormSchema>;

export const SERVER_TO_FORM_MAP: ReadonlyMap<string, FieldPath<BranchFormValues>> = new Map([
  ['name', 'name'],
  ['phoneNumber', 'phoneNumber'],
  ['email', 'email'],
  ['addressLine1', 'addressLine1'],
  ['addressLine2', 'addressLine2'],
  ['city', 'city'],
  ['state', 'state'],
  ['postalCode', 'postalCode'],
  ['countryCode', 'countryCode'],
  ['timezone', 'timezone'],
  ['currency', 'currency'],
  ['status', 'status'],
]);
