import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AppointmentRescheduleModal } from '../components/appointment-reschedule-modal';
import {
  branchWallTimeToUtcIso,
  formatInBranchZone,
  getBranchDayBoundsUtc,
  normalizeTimeZone,
  toLocalCivilDateStr,
} from '../utils/branch-timezone';

vi.mock('@/features/business/context', () => ({
  useActiveBusiness: () => ({
    activeBranch: {
      id: 'branch-nyc',
      name: 'SoHo Studio',
      timezone: 'America/New_York',
    },
    branches: [
      {
        id: 'branch-nyc',
        name: 'SoHo Studio',
        timezone: 'America/New_York',
      },
    ],
  }),
}));

vi.mock('../hooks', () => ({
  useRescheduleAppointment: () => ({
    isPending: false,
    mutateAsync: vi.fn(),
  }),
}));

describe('Branch Civil Timezone Model (FE-13)', () => {
  it('formats and round-trips wall clock times across America/New_York, Asia/Karachi, and UTC across midnight boundaries', () => {
    // 2026-10-19T00:30:00.000Z is:
    // - 2026-10-18 20:30 in America/New_York (EDT, UTC-4) -> PREVIOUS civil day!
    // - 2026-10-19 05:30 in Asia/Karachi (PKT, UTC+5)
    // - 2026-10-19 00:30 in UTC
    const utcIso = '2026-10-19T00:30:00.000Z';

    const nyParts = formatInBranchZone(utcIso, 'America/New_York');
    expect(nyParts.dateStr).toBe('2026-10-18');
    expect(nyParts.timeStr).toBe('20:30');
    expect(branchWallTimeToUtcIso(nyParts.dateStr, nyParts.timeStr, 'America/New_York')).toBe(
      utcIso,
    );

    const khiParts = formatInBranchZone(utcIso, 'Asia/Karachi');
    expect(khiParts.dateStr).toBe('2026-10-19');
    expect(khiParts.timeStr).toBe('05:30');
    expect(branchWallTimeToUtcIso(khiParts.dateStr, khiParts.timeStr, 'Asia/Karachi')).toBe(utcIso);

    const utcParts = formatInBranchZone(utcIso, 'UTC');
    expect(utcParts.dateStr).toBe('2026-10-19');
    expect(utcParts.timeStr).toBe('00:30');
    expect(branchWallTimeToUtcIso(utcParts.dateStr, utcParts.timeStr, 'UTC')).toBe(utcIso);
  });

  it('computes exact branch civil day bounds including US DST fall-back (25-hour civil day)', () => {
    // On 2026-11-01, America/New_York starts in EDT (UTC-4) at 00:00:00.000 -> 04:00:00.000Z
    // and ends in EST (UTC-5) at 23:59:59.999 -> 2026-11-02T04:59:59.999Z
    const bounds = getBranchDayBoundsUtc('2026-11-01', 1, 'America/New_York');
    expect(bounds.startCivilDate).toBe('2026-11-01');
    expect(bounds.endCivilDate).toBe('2026-11-01');
    expect(bounds.startDate).toBe('2026-11-01T04:00:00.000Z');
    expect(bounds.endDate).toBe('2026-11-02T04:59:59.999Z');

    // 3-day range in Asia/Karachi (UTC+5)
    const khiBounds = getBranchDayBoundsUtc('2026-10-18', 3, 'Asia/Karachi');
    expect(khiBounds.startCivilDate).toBe('2026-10-18');
    expect(khiBounds.endCivilDate).toBe('2026-10-20');
    expect(khiBounds.startDate).toBe('2026-10-17T19:00:00.000Z');
    expect(khiBounds.endDate).toBe('2026-10-20T18:59:59.999Z');
  });

  it('extracts local civil date string without UTC shift and falls back to UTC for invalid timezones', () => {
    const localDate = new Date(2026, 9, 18, 0, 15, 0);
    expect(toLocalCivilDateStr(localDate)).toBe('2026-10-18');
    expect(normalizeTimeZone('Invalid/Zone_Name')).toBe('UTC');
    expect(normalizeTimeZone('')).toBe('UTC');
  });

  it('initializes AppointmentRescheduleModal in the branch civil timezone instead of mixing UTC date with browser hours', () => {
    // 2026-10-19T00:30:00.000Z is Oct 18, 2026 at 8:30 PM in America/New_York.
    // Previously, `initialDate.toISOString().split('T')[0]` produced "Oct 19, 2026" (UTC)
    // while `initialDate.getHours()` produced browser-local hours (e.g. 5:30 AM in Asia/Karachi).
    const initialUtcInstant = new Date('2026-10-19T00:30:00.000Z');

    const html = renderToStaticMarkup(
      <AppointmentRescheduleModal
        appointmentId="apt-1"
        branchId="branch-nyc"
        branchTimezone="America/New_York"
        initialDate={initialUtcInstant}
        onSuccess={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(html).toContain('America/New_York');
    expect(html).toContain('Oct 18, 2026');
    expect(html).toContain('8:30 PM');
  });
});
