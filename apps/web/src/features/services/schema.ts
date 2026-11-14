import { z } from 'zod';

export type ActiveTab =
  | 'basic'
  | 'locations'
  | 'team'
  | 'resources'
  | 'addons'
  | 'online'
  | 'settings';

export type PriceType = 'fixed' | 'from' | 'free';

/**
 * Normalizes HTML number input strings so clearing an extra-time buffer field
 * produces `0` instead of `NaN` while hidden or visible (FE-18).
 */
export function parseBufferMinutes(raw: unknown): number {
  if (raw === '' || raw === null || raw === undefined) return 0;
  if (typeof raw === 'string' && raw.trim() === '') return 0;
  return Number(raw);
}

export const serviceFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Treatment name is required')
    .max(150, 'Name cannot exceed 150 characters'),
  categoryId: z.string().min(1, 'Please select a menu category'),
  description: z.string().trim().max(1000, 'Description cannot exceed 1000 characters').optional(),
  priceType: z.enum(['fixed', 'from', 'free']),
  price: z
    .string()
    .trim()
    .regex(/^\d{1,8}(\.\d{1,2})?$/, 'Price must be a valid amount (e.g. 40.00)'),
  durationMinutes: z.number().int().min(5, 'Minimum duration is 5 minutes').max(480),
  bufferBeforeMinutes: z
    .number({ error: 'Prep time must be a valid number of minutes' })
    .int('Prep time must be a whole number of minutes')
    .min(0, 'Prep time cannot be negative')
    .max(120, 'Prep time cannot exceed 120 minutes'),
  bufferAfterMinutes: z
    .number({ error: 'Clean-up time must be a valid number of minutes' })
    .int('Clean-up time must be a whole number of minutes')
    .min(0, 'Clean-up time cannot be negative')
    .max(120, 'Clean-up time cannot exceed 120 minutes'),
  color: z.string().optional(),
  isBookable: z.boolean(),
});

export type ServiceFormValues = z.infer<typeof serviceFormSchema>;

/**
 * F-14: Server-to-form field mapping for error display.
 * The backend uses defaultPrice / defaultDurationMinutes while the UI form uses price / durationMinutes.
 */
export const SERVER_TO_FORM: Record<string, keyof ServiceFormValues> = {
  name: 'name',
  categoryId: 'categoryId',
  defaultPrice: 'price',
  price: 'price',
  defaultDurationMinutes: 'durationMinutes',
  durationMinutes: 'durationMinutes',
  bufferBeforeMinutes: 'bufferBeforeMinutes',
  bufferAfterMinutes: 'bufferAfterMinutes',
  description: 'description',
  color: 'color',
  isBookable: 'isBookable',
};

/**
 * Maps each form field to its hosting tab for automatic navigation on validation error (F-14).
 */
export const FIELD_TAB: Record<keyof ServiceFormValues, ActiveTab> = {
  name: 'basic',
  categoryId: 'basic',
  priceType: 'basic',
  price: 'basic',
  durationMinutes: 'basic',
  bufferBeforeMinutes: 'basic',
  bufferAfterMinutes: 'basic',
  description: 'basic',
  color: 'basic',
  isBookable: 'online',
};

export const EXTRA_TIME_FIELDS: ReadonlySet<keyof ServiceFormValues> = new Set([
  'bufferBeforeMinutes',
  'bufferAfterMinutes',
]);

export const FIELD_ELEMENT_ID: Partial<Record<keyof ServiceFormValues, string>> = {
  name: 'service-name',
  categoryId: 'service-category',
  description: 'service-desc',
  priceType: 'price-type',
  price: 'service-price',
  durationMinutes: 'service-duration',
  bufferBeforeMinutes: 'prep-mins',
  bufferAfterMinutes: 'clean-mins',
  isBookable: 'service-online-booking-switch',
};

export interface ServiceRevealPlan {
  firstField: keyof ServiceFormValues | null;
  targetTab: ActiveTab | null;
  expandExtraTime: boolean;
  focusElementId: string | null;
}

/**
 * Pure field-to-tab & collapsed-disclosure reveal plan (F-14 / FE-18).
 * Used identically for both client (`onInvalid`) and server (`ServiceApiError`) errors.
 */
export function resolveServiceFieldReveal(
  fields: readonly (keyof ServiceFormValues)[],
): ServiceRevealPlan {
  const firstField = fields[0] ?? null;
  if (!firstField) {
    return {
      firstField: null,
      targetTab: null,
      expandExtraTime: false,
      focusElementId: null,
    };
  }
  return {
    firstField,
    targetTab: FIELD_TAB[firstField] ?? null,
    expandExtraTime: fields.some((f) => EXTRA_TIME_FIELDS.has(f)),
    focusElementId: FIELD_ELEMENT_ID[firstField] ?? null,
  };
}

/**
 * F-17: Generates duration options and injects the current value if non-standard
 * so the select never renders blank.
 */
export const BASE_DURATIONS = [
  { value: 15, label: '15min' },
  { value: 30, label: '30min' },
  { value: 45, label: '45min' },
  { value: 60, label: '1h' },
  { value: 75, label: '1h 15min' },
  { value: 90, label: '1h 30min' },
  { value: 105, label: '1h 45min' },
  { value: 120, label: '2h' },
  { value: 150, label: '2h 30min' },
  { value: 180, label: '3h' },
  { value: 240, label: '4h' },
];

export function getDurationOptions(currentMinutes?: number) {
  if (!currentMinutes || BASE_DURATIONS.some((d) => d.value === currentMinutes)) {
    return BASE_DURATIONS;
  }
  const h = Math.floor(currentMinutes / 60);
  const m = currentMinutes % 60;
  const customLabel = h > 0 ? (m > 0 ? `${h}h ${m}min` : `${h}h`) : `${m}min`;
  const options = [...BASE_DURATIONS, { value: currentMinutes, label: customLabel }];
  return options.sort((a, b) => a.value - b.value);
}
