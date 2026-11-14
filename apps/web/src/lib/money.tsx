/**
 * Shared money formatting utilities (F-18).
 * Ensures no float arithmetic for money.
 */

export interface FormatMoneyOptions {
  currency?: string;
  locale?: string;
  inCents?: boolean;
}

/**
 * Format a decimal string or integer minor units (cents) into a localized currency string.
 */
export function formatMoney(
  value: string | number | null | undefined,
  options: FormatMoneyOptions = {},
): string {
  if (value == null || value === '') return '$0.00';

  const { currency = 'USD', locale = 'en-US', inCents = false } = options;

  let cents = 0;
  if (typeof value === 'number') {
    cents = inCents ? Math.round(value) : Math.round(value * 100);
  } else {
    const trimmed = value.trim();
    if (inCents) {
      cents = Number.parseInt(trimmed, 10) || 0;
    } else {
      const parts = trimmed.split('.');
      const major = Number.parseInt(parts[0] || '0', 10) || 0;
      const minor = parts[1] ? Number.parseInt(`${parts[1]}00`.slice(0, 2), 10) : 0;
      cents = (major >= 0 ? 1 : -1) * (Math.abs(major) * 100 + minor);
    }
  }

  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return formatter.format(cents / 100);
}

export function Money({
  value,
  currency = 'USD',
  inCents = false,
  className,
}: {
  value: string | number | null | undefined;
  currency?: string;
  inCents?: boolean;
  className?: string;
}) {
  return <span className={className}>{formatMoney(value, { currency, inCents })}</span>;
}
