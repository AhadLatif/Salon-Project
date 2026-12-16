import { describe, expect, it } from 'vitest';
import { getBookingView, getPreviewBookings } from './my-bookings-preview';

describe('My bookings preview', () => {
  it('uses upcoming by default and accepts only the past filter', () => {
    expect(getBookingView(undefined)).toBe('upcoming');
    expect(getBookingView('past')).toBe('past');
    expect(getBookingView(['past', 'upcoming'])).toBe('upcoming');
    expect(getBookingView('invalid')).toBe('upcoming');
  });

  it('groups sample visits, resolving each service and Lahore studio', () => {
    const bookings = getPreviewBookings(new Date('2026-12-16T19:30:00Z'));
    expect(bookings.upcoming).toHaveLength(2);
    expect(bookings.past).toHaveLength(2);
    expect(bookings.upcoming[0]?.booking.date).toBe('2026-12-18');
    expect(bookings.past[0]?.booking.date).toBe('2026-11-18');
    for (const { booking, studio } of [...bookings.upcoming, ...bookings.past]) {
      expect(studio.city).toBe('Lahore');
      expect(studio.services).toContain(booking.service);
    }
  });
});
