import { formatMoney } from '@/lib/money';

export function toAppointmentMinorUnits(value: string | null | undefined): number {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value?.trim() ?? '');
  if (!match) return 0;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

export function formatAppointmentMoney(value: string | number, currency?: string): string {
  return currency
    ? formatMoney(value, { currency, inCents: typeof value === 'number' })
    : 'Price unavailable';
}
