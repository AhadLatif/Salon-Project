import { marketplaceTimeZone } from './marketplace-locale';
import { sampleTimes } from './preview-booking-slots';

export type PreviewDay = {
  key: string;
  weekday: string;
  day: string;
  label: string;
  times: readonly string[];
};

const studioDate = new Intl.DateTimeFormat('en-PK', {
  timeZone: marketplaceTimeZone,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});
const fullDate = new Intl.DateTimeFormat('en-PK', {
  timeZone: 'UTC',
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});
const weekday = new Intl.DateTimeFormat('en-PK', { timeZone: 'UTC', weekday: 'short' });
const dayOfMonth = new Intl.DateTimeFormat('en-PK', { timeZone: 'UTC', day: 'numeric' });

export function createPreviewDays(now = new Date()): PreviewDay[] {
  const parts = studioDate.formatToParts(now);
  const number = (type: 'day' | 'month' | 'year') =>
    Number(parts.find((part) => part.type === type)?.value);
  return sampleTimes.map((times, index) => {
    // A UTC calendar anchor keeps date-only arithmetic independent of the device's time zone.
    const date = new Date(Date.UTC(number('year'), number('month') - 1, number('day') + index + 1));
    return {
      key: date.toISOString().slice(0, 10),
      weekday: weekday.format(date),
      day: dayOfMonth.format(date),
      label: fullDate.format(date),
      times,
    };
  });
}

export function getPreviewService(
  services: readonly string[],
  service: string | string[] | undefined,
): string | null {
  return typeof service === 'string' && services.includes(service) ? service : null;
}
