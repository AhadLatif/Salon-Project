import { Clock, MapPin, Store } from 'lucide-react';
import type { FieldPath } from 'react-hook-form';
import { z } from 'zod';
import type { EditorTabGroup } from '@/components/layout/editor-sheet-layout';
import type { BranchOpeningHour } from '../types';

export type BranchEditorTab = 'general' | 'address' | 'hours';

export const BRANCH_EDITOR_TABS: EditorTabGroup<BranchEditorTab>[] = [
  {
    title: 'Location Profile',
    items: [
      { id: 'general', label: 'General info', icon: Store },
      { id: 'address', label: 'Address & Region', icon: MapPin },
    ],
  },
  {
    title: 'Operating Schedule',
    items: [{ id: 'hours', label: 'Opening hours', icon: Clock }],
  },
];

export const FIELD_TO_TAB: Record<string, BranchEditorTab> = {
  name: 'general',
  phoneNumber: 'general',
  email: 'general',
  status: 'general',
  addressLine1: 'address',
  addressLine2: 'address',
  city: 'address',
  state: 'address',
  postalCode: 'address',
  countryCode: 'address',
  timezone: 'address',
  currency: 'address',
};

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

export function isValidIanaTimezone(value: string): boolean {
  if (!value) return false;
  if (value === 'UTC') return true;
  try {
    if (typeof Intl.supportedValuesOf === 'function') {
      const supported = Intl.supportedValuesOf('timeZone');
      if (supported.includes(value)) return true;
    }
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const IANA_TIMEZONE_GROUPS: ReadonlyArray<{
  region: string;
  zones: ReadonlyArray<{ value: string; label: string }>;
}> = [
  {
    region: 'Universal',
    zones: [{ value: 'UTC', label: 'UTC (Coordinated Universal Time)' }],
  },
  {
    region: 'Americas',
    zones: [
      { value: 'America/New_York', label: 'America/New_York (Eastern)' },
      { value: 'America/Chicago', label: 'America/Chicago (Central)' },
      { value: 'America/Denver', label: 'America/Denver (Mountain)' },
      { value: 'America/Phoenix', label: 'America/Phoenix (Arizona)' },
      { value: 'America/Los_Angeles', label: 'America/Los_Angeles (Pacific)' },
      { value: 'America/Anchorage', label: 'America/Anchorage (Alaska)' },
      { value: 'Pacific/Honolulu', label: 'Pacific/Honolulu (Hawaii)' },
      { value: 'America/Toronto', label: 'America/Toronto (Eastern Canada)' },
      { value: 'America/Vancouver', label: 'America/Vancouver (Pacific Canada)' },
      { value: 'America/Mexico_City', label: 'America/Mexico_City' },
      { value: 'America/Sao_Paulo', label: 'America/Sao_Paulo' },
      { value: 'America/Buenos_Aires', label: 'America/Buenos_Aires' },
    ],
  },
  {
    region: 'Europe & UK',
    zones: [
      { value: 'Europe/London', label: 'Europe/London (UK & Ireland)' },
      { value: 'Europe/Paris', label: 'Europe/Paris (Central Europe)' },
      { value: 'Europe/Berlin', label: 'Europe/Berlin (Germany)' },
      { value: 'Europe/Madrid', label: 'Europe/Madrid (Spain)' },
      { value: 'Europe/Rome', label: 'Europe/Rome (Italy)' },
      { value: 'Europe/Amsterdam', label: 'Europe/Amsterdam (Netherlands)' },
      { value: 'Europe/Zurich', label: 'Europe/Zurich (Switzerland)' },
      { value: 'Europe/Stockholm', label: 'Europe/Stockholm (Nordics)' },
      { value: 'Europe/Warsaw', label: 'Europe/Warsaw (Poland)' },
      { value: 'Europe/Athens', label: 'Europe/Athens (Eastern Europe)' },
      { value: 'Europe/Istanbul', label: 'Europe/Istanbul (Turkey)' },
    ],
  },
  {
    region: 'Middle East & Africa',
    zones: [
      { value: 'Asia/Dubai', label: 'Asia/Dubai (UAE & Gulf)' },
      { value: 'Asia/Riyadh', label: 'Asia/Riyadh (Saudi Arabia)' },
      { value: 'Asia/Qatar', label: 'Asia/Qatar' },
      { value: 'Africa/Cairo', label: 'Africa/Cairo (Egypt)' },
      { value: 'Africa/Johannesburg', label: 'Africa/Johannesburg (South Africa)' },
      { value: 'Africa/Lagos', label: 'Africa/Lagos (West Africa)' },
    ],
  },
  {
    region: 'Asia & Pacific',
    zones: [
      { value: 'Asia/Karachi', label: 'Asia/Karachi (Pakistan)' },
      { value: 'Asia/Kolkata', label: 'Asia/Kolkata (India)' },
      { value: 'Asia/Bangkok', label: 'Asia/Bangkok (Indochina)' },
      { value: 'Asia/Singapore', label: 'Asia/Singapore' },
      { value: 'Asia/Hong_Kong', label: 'Asia/Hong_Kong' },
      { value: 'Asia/Tokyo', label: 'Asia/Tokyo (Japan)' },
      { value: 'Asia/Seoul', label: 'Asia/Seoul (South Korea)' },
      { value: 'Australia/Sydney', label: 'Australia/Sydney (Eastern Australia)' },
      { value: 'Australia/Melbourne', label: 'Australia/Melbourne' },
      { value: 'Australia/Perth', label: 'Australia/Perth (Western Australia)' },
      { value: 'Pacific/Auckland', label: 'Pacific/Auckland (New Zealand)' },
    ],
  },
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
  timezone: z
    .string()
    .trim()
    .min(1, 'Timezone is required (e.g. America/New_York)')
    .refine(isValidIanaTimezone, 'Select a valid IANA timezone (e.g. America/New_York)'),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .length(3, 'Currency must be 3 uppercase letters (e.g. USD, EUR)'),
  status: z.enum(['active', 'inactive', 'archived']),
  confirmedPin: z
    .object({
      addressKey: z.string(),
      point: z.object({
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
      }),
    })
    .nullable(),
});

export type BranchFormValues = z.infer<typeof branchFormSchema>;

export function branchAddressKey(street: string, city: string, country: string) {
  return JSON.stringify([street.trim(), city.trim().toLowerCase(), country.trim().toUpperCase()]);
}

export function confirmedPinPayload(
  form: Pick<BranchFormValues, 'addressLine1' | 'city' | 'countryCode' | 'confirmedPin'>,
) {
  const pin = form.confirmedPin;
  if (!pin || pin.addressKey !== branchAddressKey(form.addressLine1, form.city, form.countryCode)) {
    return {};
  }
  return { latitude: pin.point.latitude.toFixed(6), longitude: pin.point.longitude.toFixed(6) };
}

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
