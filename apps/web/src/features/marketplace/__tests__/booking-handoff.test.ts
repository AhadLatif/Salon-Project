import { describe, expect, it, vi } from 'vitest';
import {
  type BookingDraft,
  bookingReturnPath,
  startBookingHandoff,
  takeBookingDraft,
} from '../booking-handoff';

const branchId = 'aa3e0a40-745c-41d8-9241-977801b3c042';
const draft: BookingDraft = {
  serviceIds: ['cut', 'color'],
  slot: {
    staffMemberId: 'stylist',
    startsAt: '2030-01-02T13:00:00Z',
    endsAt: '2030-01-02T15:00:00Z',
  },
  firstName: 'Guest',
  lastName: '',
  phoneNumber: '',
  notes: 'Keep this in memory',
};

describe('guest booking handoff', () => {
  it('restores the draft once for the original branch and rejects outside return URLs', () => {
    const path = startBookingHandoff('gulberg-salon', branchId, draft);
    expect(bookingReturnPath(path)).toBe(path);
    expect(bookingReturnPath(`//example.test${path}`)).toBeNull();
    expect(bookingReturnPath(`https://example.test${path}`)).toBeNull();
    expect(bookingReturnPath('/partner')).toBeNull();
    expect(bookingReturnPath(`${path}&next=//example.test`)).toBeNull();
    expect(path).not.toContain(draft.notes);
    expect(
      takeBookingDraft(path.replace(branchId, 'bb3e0a40-745c-41d8-9241-977801b3c042')),
    ).toBeUndefined();
    expect(takeBookingDraft(path)).toEqual(draft);
    expect(takeBookingDraft(path)).toBeUndefined();
  });

  it('expires an abandoned draft', () => {
    vi.useFakeTimers();
    try {
      const path = startBookingHandoff('gulberg-salon', branchId, draft);
      vi.advanceTimersByTime(15 * 60_000);
      expect(takeBookingDraft(path)).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
});
