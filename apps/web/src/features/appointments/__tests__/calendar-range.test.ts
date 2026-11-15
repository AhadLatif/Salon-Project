import { describe, expect, it } from 'vitest';
import {
  BASE_END_HOUR,
  BASE_START_HOUR,
  computeCalendarRange,
  isoDayOfCivilDate,
  isSlotInPast,
  resolveDayHours,
} from '../utils/calendar-range';

const weekdayHours = (opensAt: string, closesAt: string) =>
  [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, isClosed: false, opensAt, closesAt }));

describe('computeCalendarRange', () => {
  it('anchors to the stable 8 AM - 8 PM baseline by default', () => {
    const range = computeCalendarRange({
      openingHours: weekdayHours('09:00:00', '18:00:00'),
      appointments: [],
      timeZone: 'UTC',
    });
    expect(range.startHour).toBe(BASE_START_HOUR);
    expect(range.endHour).toBe(BASE_END_HOUR);
    expect(range.hours[0]).toBe(8);
  });

  it('expands earlier if a branch opens earlier than 8 AM or has early appointments', () => {
    const range = computeCalendarRange({
      openingHours: weekdayHours('06:00:00', '18:00:00'),
      appointments: [
        {
          status: 'confirmed',
          scheduledStartAt: '2026-11-09T05:00:00Z',
          scheduledEndAt: '2026-11-09T05:45:00Z',
        },
      ],
      timeZone: 'UTC',
    });
    expect(range.startHour).toBe(5);
    expect(range.endHour).toBe(BASE_END_HOUR);
  });

  it('expands later if a branch closes later than 8 PM or has late appointments', () => {
    const range = computeCalendarRange({
      openingHours: weekdayHours('09:00:00', '22:00:00'),
      appointments: [],
      timeZone: 'UTC',
    });
    expect(range.startHour).toBe(BASE_START_HOUR);
    expect(range.endHour).toBe(22);
  });

  it('ignores cancelled appointments when expanding range', () => {
    const range = computeCalendarRange({
      openingHours: weekdayHours('09:00:00', '18:00:00'),
      appointments: [
        {
          status: 'cancelled',
          scheduledStartAt: '2026-11-09T04:00:00Z',
          scheduledEndAt: '2026-11-09T04:45:00Z',
        },
      ],
      timeZone: 'UTC',
    });
    expect(range.startHour).toBe(BASE_START_HOUR);
  });
});

describe('isoDayOfCivilDate & resolveDayHours', () => {
  it('correctly maps Sunday to ISO day 7 and Monday to 1', () => {
    // 2026-11-08 was Sunday
    expect(isoDayOfCivilDate('2026-11-08')).toBe(7);
    // 2026-11-09 was Monday
    expect(isoDayOfCivilDate('2026-11-09')).toBe(1);
  });

  it('correctly resolves open intervals and closed days', () => {
    const hours = [
      { dayOfWeek: 1, isClosed: false, opensAt: '09:00:00', closesAt: '17:00:00' },
      { dayOfWeek: 7, isClosed: true, opensAt: null, closesAt: null },
    ];

    const monday = resolveDayHours(hours, '2026-11-09');
    expect(monday.known).toBe(true);
    expect(monday.isClosed).toBe(false);
    expect(monday.intervals).toEqual([{ openMinutes: 540, closeMinutes: 1020 }]);

    const sunday = resolveDayHours(hours, '2026-11-08');
    expect(sunday.known).toBe(true);
    expect(sunday.isClosed).toBe(true);
    expect(sunday.intervals).toEqual([]);
  });
});

describe('isSlotInPast', () => {
  const now = { dateStr: '2026-11-09', hour: 12, minute: 0 };

  it('detects past days, future days, and past minutes', () => {
    expect(isSlotInPast('2026-11-08', 600, now)).toBe(true);
    expect(isSlotInPast('2026-11-10', 600, now)).toBe(false);
    // 11:30 AM is earlier than 12:00 PM - 5 min grace
    expect(isSlotInPast('2026-11-09', 11 * 60 + 30, now)).toBe(true);
    // 12:30 PM is in the future
    expect(isSlotInPast('2026-11-09', 12 * 60 + 30, now)).toBe(false);
  });
});
