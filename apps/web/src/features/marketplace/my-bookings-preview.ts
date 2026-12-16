import { sampleVisits } from './book-again-data';
import { createPreviewDays } from './booking-preview-data';
import { getStudio } from './catalogue';

export const bookingViews = ['upcoming', 'past'] as const;
export type BookingView = (typeof bookingViews)[number];

export function getBookingView(value: string | string[] | undefined): BookingView {
  return value === 'past' ? 'past' : 'upcoming';
}

const upcomingExamples = [
  {
    id: 'sample-upcoming-haircut',
    studioSlug: 'luxe-hair-beauty',
    service: 'Haircut & Blow-Dry',
    dayIndex: 0,
    timeIndex: 1,
  },
  {
    id: 'sample-upcoming-nails',
    studioSlug: 'blush-nail-atelier',
    service: 'Gel Manicure',
    dayIndex: 3,
    timeIndex: 1,
  },
] as const;

export type PreviewBooking = {
  id: string;
  studioSlug: string;
  service: string;
  date: string;
  dateLabel: string;
  time: string;
};

export function getPreviewBookings(now = new Date()) {
  const days = createPreviewDays(now);
  const upcoming: PreviewBooking[] = upcomingExamples.flatMap((example) => {
    const day = days[example.dayIndex];
    const time = day?.times[example.timeIndex];
    if (!day || !time) return [];
    return [{
      id: example.id,
      studioSlug: example.studioSlug,
      service: example.service,
      date: day.key,
      dateLabel: day.label,
      time,
    }];
  });

  const resolve = (bookings: readonly PreviewBooking[]) =>
    bookings.flatMap((booking) => {
      const studio = getStudio(booking.studioSlug);
      return studio?.services.includes(booking.service) ? [{ booking, studio }] : [];
    });

  return {
    upcoming: resolve(upcoming).sort((a, b) => a.booking.date.localeCompare(b.booking.date)),
    past: resolve(sampleVisits).sort((a, b) => b.booking.date.localeCompare(a.booking.date)),
  };
}
