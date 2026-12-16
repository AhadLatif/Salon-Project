export type SampleVisit = {
  id: string;
  studioSlug: string;
  service: string;
  date: string;
  dateLabel: string;
  time: string;
};

export const sampleVisits: readonly SampleVisit[] = [
  {
    id: 'sample-blowout',
    studioSlug: 'luxe-hair-beauty',
    service: 'Signature Blowout',
    date: '2026-11-18',
    dateLabel: 'November 18, 2026',
    time: '11:00 AM',
  },
  {
    id: 'sample-manicure',
    studioSlug: 'blush-nail-atelier',
    service: 'Gel Manicure',
    date: '2026-11-04',
    dateLabel: 'November 4, 2026',
    time: '1:30 PM',
  },
];

export function getSampleRepeatVisit(
  id: string | string[] | undefined,
  studioSlug: string,
  service: string,
): SampleVisit | null {
  if (typeof id !== 'string') return null;

  return (
    sampleVisits.find(
      (visit) => visit.id === id && visit.studioSlug === studioSlug && visit.service === service,
    ) ?? null
  );
}

export function getSampleRepeatHref(visit: SampleVisit) {
  return `/studios/${visit.studioSlug}/booking?service=${encodeURIComponent(visit.service)}&repeat=${encodeURIComponent(visit.id)}`;
}
