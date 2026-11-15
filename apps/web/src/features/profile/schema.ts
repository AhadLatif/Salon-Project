import { z } from 'zod';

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

export const personalDetailsSchema = z.object({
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
  countryCode: z.string().min(1, 'Country code is required'),
  phoneNumber: z.string().trim().optional(),
});

export type PersonalDetailsFormValues = z.infer<typeof personalDetailsSchema>;

export const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters long'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>;
