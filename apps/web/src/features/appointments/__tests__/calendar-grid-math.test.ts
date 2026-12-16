import { describe, expect, it } from 'vitest';
import type { Appointment } from '../types';
import {
  CALENDAR_SLOT_HEIGHT_PX,
  CALENDAR_TOTAL_SLOTS,
  computeSelectedSlotBox,
  formatSlotTimeLabel,
  layoutAppointmentsByColumn,
  layoutAppointmentsByDay,
  resolveSlotFromOffsetY,
  setElementVerticalBounds,
} from '../utils/calendar-grid-math';

function appointment(
  id: string,
  start: string,
  staffMemberId: string,
  status: Appointment['status'] = 'confirmed',
): Appointment {
  const end = new Date(Date.parse(start) + 30 * 60 * 1000).toISOString();
  return {
    id,
    businessId: 'salon',
    branchId: 'branch',
    businessCustomerId: null,
    bookingChannel: 'walk_in',
    status,
    scheduledStartAt: start,
    scheduledEndAt: end,
    createdAt: start,
    updatedAt: start,
    segments: [
      {
        id: `${id}-segment`,
        appointmentId: id,
        serviceId: 'cut',
        staffMemberId,
        serviceName: 'Cut',
        staffName: staffMemberId,
        unitPrice: '35.00',
        durationMinutes: 30,
        startsAt: start,
        endsAt: end,
        sequence: 0,
      },
    ],
  };
}

describe('calendar-grid-math', () => {
  it('preserves overlapping lanes within each staff column and omits cancelled appointments', () => {
    const start = '2026-12-16T14:00:00.000Z';
    const columns = layoutAppointmentsByColumn(
      [
        appointment('one', start, 'Jess'),
        appointment('two', start, 'Jess'),
        appointment('three', start, 'Amal'),
        appointment('cancelled', start, 'Jess', 'cancelled'),
      ],
      ({ segments }) => segments[0]?.staffMemberId,
    );

    expect(
      columns
        .get('Jess')
        ?.map(({ item, columnIndex, totalColumns }) => [item.id, columnIndex, totalColumns]),
    ).toEqual([
      ['one', 0, 2],
      ['two', 1, 2],
    ]);
    expect(columns.get('Amal')?.map(({ item, totalColumns }) => [item.id, totalColumns])).toEqual([
      ['three', 1],
    ]);
  });

  it('groups by branch date and applies the staff filter before laying out the day', () => {
    const columns = layoutAppointmentsByDay(
      [
        appointment('late', '2026-12-17T03:30:00.000Z', 'Jess'),
        appointment('unselected', '2026-12-17T03:30:00.000Z', 'Amal'),
        appointment('next', '2026-12-17T15:00:00.000Z', 'Jess'),
      ],
      'America/New_York',
      ['Jess'],
    );

    expect(columns.get('2026-12-16')?.map(({ item }) => item.id)).toEqual(['late']);
    expect(columns.get('2026-12-17')?.map(({ item }) => item.id)).toEqual(['next']);
  });

  describe('resolveSlotFromOffsetY', () => {
    it('maps offsetY = 0 to 07:00 (slot 0)', () => {
      const slot = resolveSlotFromOffsetY(0);
      expect(slot).toEqual({
        slotIndex: 0,
        hour: 7,
        minute: 0,
        timeStr: '07:00',
        label: '7:00am',
        topPx: 0,
        bottomPx: 18,
        heightPx: 18,
      });
    });

    it('maps 15-minute increments (18px per slot) accurately across hours', () => {
      expect(resolveSlotFromOffsetY(17.9).timeStr).toBe('07:00');
      expect(resolveSlotFromOffsetY(18).timeStr).toBe('07:15');
      expect(resolveSlotFromOffsetY(36).timeStr).toBe('07:30');
      expect(resolveSlotFromOffsetY(54).timeStr).toBe('07:45');
      expect(resolveSlotFromOffsetY(72).timeStr).toBe('08:00');
      expect(resolveSlotFromOffsetY(144).timeStr).toBe('09:00');
    });

    it('clamps negative or NaN offsets to the first slot (07:00)', () => {
      expect(resolveSlotFromOffsetY(-45).timeStr).toBe('07:00');
      expect(resolveSlotFromOffsetY(Number.NaN).timeStr).toBe('07:00');
    });

    it('clamps offsets past the bottom of the 1080px grid to the final 21:45 slot', () => {
      const lastSlot = resolveSlotFromOffsetY(2500);
      expect(lastSlot.slotIndex).toBe(CALENDAR_TOTAL_SLOTS - 1);
      expect(lastSlot.timeStr).toBe('21:45');
      expect(lastSlot.label).toBe('9:45pm');
      expect(lastSlot.topPx).toBe((CALENDAR_TOTAL_SLOTS - 1) * CALENDAR_SLOT_HEIGHT_PX);
      expect(lastSlot.bottomPx).toBe(1080);
    });
  });

  describe('formatSlotTimeLabel', () => {
    it('formats 24h hours and minutes into compact 12-hour labels', () => {
      expect(formatSlotTimeLabel(0, 0)).toBe('12:00am');
      expect(formatSlotTimeLabel(7, 5)).toBe('7:05am');
      expect(formatSlotTimeLabel(12, 0)).toBe('12:00pm');
      expect(formatSlotTimeLabel(15, 30)).toBe('3:30pm');
      expect(formatSlotTimeLabel(21, 45)).toBe('9:45pm');
    });
  });

  describe('computeSelectedSlotBox', () => {
    it('computes topPx, heightPx, and label in the branch timezone when civil date matches', () => {
      // 2026-11-09T14:30:00.000Z is 09:30 in America/New_York (EST, UTC-5)
      const startTime = new Date('2026-11-09T14:30:00.000Z');
      const box = computeSelectedSlotBox(
        { startTime, durationMinutes: 45 },
        '2026-11-09',
        'America/New_York',
      );

      expect(box).not.toBeNull();
      // 09:30 is 150 minutes after 07:00 -> 150 * 1.2 = 180px
      expect(box?.topPx).toBe(180);
      // 45 minutes * 1.2 = 54px
      expect(box?.heightPx).toBe(54);
      expect(box?.label).toBe('9:30am');
    });

    it('returns null when selectedSlot is null or on a different civil date in branch timezone', () => {
      expect(computeSelectedSlotBox(null, '2026-11-09', 'UTC')).toBeNull();

      const startTime = new Date('2026-11-09T14:30:00.000Z');
      expect(
        computeSelectedSlotBox({ startTime, durationMinutes: 30 }, '2026-11-10', 'UTC'),
      ).toBeNull();
    });
  });

  describe('setElementVerticalBounds', () => {
    it('applies top and height pixel strings to an element and handles null safely', () => {
      expect(() => setElementVerticalBounds(null, 100, 50)).not.toThrow();

      const mockEl = { style: { top: '', height: '' } } as unknown as HTMLElement;
      setElementVerticalBounds(mockEl, 144, 36);
      expect(mockEl.style.top).toBe('144px');
      expect(mockEl.style.height).toBe('36px');
    });
  });
});
