import { z } from 'zod';
import { COUNTRY_CODES, normalizePhoneNumber } from '@/features/profile/schema';

export { COUNTRY_CODES, normalizePhoneNumber };

export function parseBusinessPhone(rawPhone?: string | null): {
  countryCode: string;
  phoneNumber: string;
} {
  if (!rawPhone) return { countryCode: '+1', phoneNumber: '' };
  const matched = COUNTRY_CODES.find((c) => rawPhone.startsWith(c.code));
  if (matched) {
    return {
      countryCode: matched.code,
      phoneNumber: rawPhone.slice(matched.code.length),
    };
  }
  return { countryCode: '+1', phoneNumber: rawPhone.replace(/^\+/, '') };
}

const optionalUrlOrHandleSchema = z
  .string()
  .trim()
  .max(200, 'Must be 200 characters or fewer')
  .optional()
  .or(z.literal(''));

export const businessSettingsSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Business name is required')
      .max(100, 'Business name cannot exceed 100 characters'),
    email: z
      .string()
      .trim()
      .min(1, 'Business email is required')
      .email('Please enter a valid business email address')
      .max(320, 'Email cannot exceed 320 characters'),
    countryCode: z.string().min(1, 'Country code is required'),
    phoneNumber: z.string().trim().min(1, 'Business phone number is required'),
    description: z
      .string()
      .trim()
      .max(500, 'Description cannot exceed 500 characters')
      .optional()
      .or(z.literal('')),
    website: optionalUrlOrHandleSchema,
    instagram: optionalUrlOrHandleSchema,
    facebook: optionalUrlOrHandleSchema,
  })
  .superRefine((data, ctx) => {
    const normalized = normalizePhoneNumber(data.countryCode, data.phoneNumber);
    if (!normalized || !/^\+[1-9]\d{6,14}$/.test(normalized)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['phoneNumber'],
        message: 'Enter a valid phone number (7 to 14 digits without leading country code)',
      });
    }
  });

export type BusinessSettingsFormValues = z.infer<typeof businessSettingsSchema>;

export function buildSocialLinksPayload(values: {
  website?: string;
  instagram?: string;
  facebook?: string;
}): Record<string, string> | null {
  const links: Record<string, string> = {};
  const website = values.website?.trim();
  const instagram = values.instagram?.trim();
  const facebook = values.facebook?.trim();

  if (website) links.website = website;
  if (instagram) links.instagram = instagram;
  if (facebook) links.facebook = facebook;

  return Object.keys(links).length > 0 ? links : null;
}
