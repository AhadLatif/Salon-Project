export type PreviewDay = {
  key: string;
  weekday: string;
  day: string;
  label: string;
  times: readonly string[];
};

const studioTimezone = 'America/New_York';
const studioDate = new Intl.DateTimeFormat('en-US', {
  timeZone: studioTimezone,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});
const fullDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});
const weekday = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' });
const dayOfMonth = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', day: 'numeric' });

const sampleTimes = [
  ['9:30 AM', '11:00 AM', '1:30 PM', '3:00 PM'],
  ['10:00 AM', '12:30 PM', '2:00 PM'],
  [],
  ['9:30 AM', '12:00 PM', '4:00 PM'],
  ['10:30 AM', '1:00 PM', '3:30 PM'],
  ['11:00 AM', '2:30 PM'],
  ['9:00 AM', '10:30 AM', '2:00 PM'],
] as const;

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
