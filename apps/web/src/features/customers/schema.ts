import { z } from 'zod';
import type { CreateCustomerInput, Customer, UpdateCustomerInput } from './types';

export type SubPanelTab = 'profile' | 'addresses' | 'emergency' | 'settings';

export const COUNTRY_CODES = [
  { code: '+1', country: 'US/CA' },
  { code: '+44', country: 'UK' },
  { code: '+61', country: 'AU' },
  { code: '+33', country: 'FR' },
  { code: '+49', country: 'DE' },
  { code: '+971', country: 'UAE' },
  { code: '+92', country: 'PK' },
  { code: '+91', country: 'IN' },
] as const;

/**
 * Normalizes phone numbers with country code into valid E.164 format (+[1-9][0-9]{1,14}).
 * Handles spaces, parentheses, dashes, leading zeros, and pasted full international numbers.
 */
export function normalizePhoneNumber(
  countryCode: string,
  rawPhone?: string | null,
): string | undefined {
  if (!rawPhone) return undefined;
  const trimmed = rawPhone.trim();
  if (!trimmed) return undefined;

  // If user pasted a full number with a leading '+', extract digits and keep the '+'
  if (trimmed.startsWith('+')) {
    const digitsOnly = trimmed.slice(1).replace(/\D/g, '');
    return digitsOnly ? `+${digitsOnly}` : undefined;
  }

  // Extract all digit characters
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return undefined;

  const cleanCountryCode = countryCode.startsWith('+') ? countryCode : `+${countryCode}`;
  const codeDigits = cleanCountryCode.replace(/\D/g, '');

  // Prevent duplicating country code if user already typed the country digits (e.g. 12125550147)
  if (digits.startsWith(codeDigits) && digits.length > codeDigits.length + 6) {
    return `+${digits}`;
  }

  // Remove single leading zero if entered in national trunk format (e.g. 0300... or 07...)
  const subscriberDigits = digits.startsWith('0') ? digits.slice(1) : digits;

  return `${cleanCountryCode}${subscriberDigits}`;
}

export const clientCustomerSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(200),
  lastName: z.string().trim().max(200).optional(),
  email: z
    .string()
    .trim()
    .max(255)
    .refine(
      (val) => {
        if (!val) return true;
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
      },
      { message: 'Please enter a valid email address' },
    )
    .optional(),
  countryCode: z.string(),
  phoneNumber: z
    .string()
    .trim()
    .refine(
      (val) => {
        if (!val) return true;
        const digits = val.replace(/\D/g, '');
        return digits.length >= 7 && digits.length <= 15;
      },
      { message: 'Phone number must contain between 7 and 15 digits' },
    )
    .optional(),
  dateOfBirth: z
    .string()
    .trim()
    .refine(
      (val) => {
        if (!val) return true;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
        const [year, month, day] = val.split('-').map(Number);
        if (!year || !month || !day) return false;
        const date = new Date(Date.UTC(year, month - 1, day));
        return (
          date.getUTCFullYear() === year &&
          date.getUTCMonth() === month - 1 &&
          date.getUTCDate() === day
        );
      },
      { message: 'Date of birth must be a valid YYYY-MM-DD calendar date' },
    )
    .optional(),
  gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say', '']).optional(),
  pronouns: z.string().optional(),
  addressLine1: z.string().optional(),
  addressLine2: z.string().optional(),
  city: z.string().optional(),
  stateProvince: z.string().optional(),
  postalCode: z.string().optional(),
  country: z.string().optional(),
  emergencyName: z.string().optional(),
  emergencyRelation: z.string().optional(),
  emergencyPhone: z.string().optional(),
  emergencyEmail: z.string().optional(),
  marketingOptIn: z.boolean(),
  appointmentReminders: z.boolean(),
});

export type ClientFormValues = z.infer<typeof clientCustomerSchema>;

export const DEFAULT_CUSTOMER_VALUES: ClientFormValues = {
  firstName: '',
  lastName: '',
  email: '',
  countryCode: '+1',
  phoneNumber: '',
  dateOfBirth: '',
  gender: '',
  pronouns: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  stateProvince: '',
  postalCode: '',
  country: '',
  emergencyName: '',
  emergencyRelation: '',
  emergencyPhone: '',
  emergencyEmail: '',
  marketingOptIn: true,
  appointmentReminders: true,
};

export const FIELD_TO_TAB: Record<string, SubPanelTab> = {
  firstName: 'profile',
  lastName: 'profile',
  email: 'profile',
  countryCode: 'profile',
  phoneNumber: 'profile',
  dateOfBirth: 'profile',
  gender: 'profile',
  pronouns: 'profile',
  addressLine1: 'addresses',
  addressLine2: 'addresses',
  city: 'addresses',
  stateProvince: 'addresses',
  postalCode: 'addresses',
  country: 'addresses',
  emergencyName: 'emergency',
  emergencyRelation: 'emergency',
  emergencyPhone: 'emergency',
  emergencyEmail: 'emergency',
  marketingOptIn: 'settings',
  appointmentReminders: 'settings',
};

export const SERVER_TO_FORM: ReadonlyMap<string, keyof ClientFormValues> = new Map([
  ['firstName', 'firstName'],
  ['lastName', 'lastName'],
  ['email', 'email'],
  ['phoneNumber', 'phoneNumber'],
  ['dateOfBirth', 'dateOfBirth'],
  ['gender', 'gender'],
  ['marketingOptIn', 'marketingOptIn'],
]);

function resolveNullablePatchField(
  nextValue: string | undefined,
  previousValue: string | null | undefined,
  hasBaseline: boolean,
): string | null | undefined {
  if (nextValue) return nextValue;
  if (!hasBaseline || previousValue) return null;
  return undefined;
}

export function buildCreateCustomerPayload(data: ClientFormValues): CreateCustomerInput {
  return {
    firstName: data.firstName.trim(),
    lastName: data.lastName?.trim() || undefined,
    email: data.email?.trim() || undefined,
    phoneNumber: normalizePhoneNumber(data.countryCode, data.phoneNumber),
    gender: data.gender ? (data.gender as Customer['gender']) : undefined,
    dateOfBirth: data.dateOfBirth?.trim() || undefined,
    marketingOptIn: data.marketingOptIn,
  };
}

export function buildUpdateCustomerPayload(
  data: ClientFormValues,
  existing?: Pick<Customer, 'lastName' | 'email' | 'phoneNumber' | 'dateOfBirth' | 'gender'> | null,
): UpdateCustomerInput {
  const hasBaseline = Boolean(existing);
  const cleanLastName = data.lastName?.trim() || undefined;
  const cleanEmail = data.email?.trim() || undefined;
  const fullPhone = normalizePhoneNumber(data.countryCode, data.phoneNumber);
  const cleanDob = data.dateOfBirth?.trim() || undefined;
  const cleanGender = data.gender ? (data.gender as Customer['gender']) : undefined;

  return {
    firstName: data.firstName.trim(),
    lastName: resolveNullablePatchField(cleanLastName, existing?.lastName, hasBaseline),
    email: resolveNullablePatchField(cleanEmail, existing?.email, hasBaseline),
    phoneNumber: resolveNullablePatchField(fullPhone, existing?.phoneNumber, hasBaseline),
    dateOfBirth: resolveNullablePatchField(cleanDob, existing?.dateOfBirth, hasBaseline),
    gender:
      cleanGender ??
      (existing?.gender && existing.gender !== 'prefer_not_to_say'
        ? 'prefer_not_to_say'
        : undefined),
    marketingOptIn: data.marketingOptIn,
  };
}
