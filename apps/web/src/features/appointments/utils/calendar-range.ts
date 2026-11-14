import { formatInBranchZone } from './branch-timezone';
import { CALENDAR_HOUR_HEIGHT_PX } from './calendar-grid-math';

/** Branch opening hours row as exposed by the active branch (dayOfWeek: 1 = Monday ... 7 = Sunday). */
export interface CalendarOpeningHour {
  dayOfWeek: number;
  isClosed: boolean;
  opensAt?: string | null;
  closesAt?: string | null;
}

/** Visible vertical window of the calendar; `endHour` is the last rendered hour row (inclusive). */
export interface CalendarRange {
  startHour: number;
  endHour: number;
  startMinutes: number;
  endMinutes: number;
  hours: readonly number[];
  totalHeightPx: number;
}

export const BASE_START_HOUR = 8; // 8:00 AM stable baseline
export const BASE_END_HOUR = 20; // 8:00 PM stable baseline (20:00..20:45)
const MIN_VISIBLE_HOURS = 8;

/** Parses "HH:mm" / "HH:mm:ss" into minutes since midnight, or `null` if unusable. */
export function parseClockMinutes(value?: string | null): number | null {
  if (!value) return null;
  const [h, m] = value.split(':').map(Number);
  if (h === undefined || !Number.isFinite(h)) return null;
  return h * 60 + (m !== undefined && Number.isFinite(m) ? m : 0);
}

export function buildCalendarRange(startHour: number, endHour: number): CalendarRange {
  let start = Math.max(0, Math.min(23, startHour));
  let end = Math.max(0, Math.min(23, endHour));
  if (end - start + 1 < MIN_VISIBLE_HOURS) {
    end = Math.min(23, start + MIN_VISIBLE_HOURS - 1);
    start = Math.min(start, end - MIN_VISIBLE_HOURS + 1);
  }
  const hours = Array.from({ length: end - start + 1 }, (_, i) => start + i);
  return {
    startHour: start,
    endHour: end,
    startMinutes: start * 60,
    endMinutes: (end + 1) * 60,
    hours,
    totalHeightPx: hours.length * CALENDAR_HOUR_HEIGHT_PX,
  };
}

interface RangeAppointment {
  status: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
}

/**
 * Derives a predictable calendar window anchored to a stable 8 AM – 8 PM baseline.
 * Expands earlier/later ONLY when branch hours or active appointments exceed that window,
 * so the calendar never erratically jumps or truncates morning hours.
 */
export function computeCalendarRange(input: {
  openingHours?: readonly CalendarOpeningHour[] | null;
  appointments: readonly RangeAppointment[];
  timeZone: string;
}): CalendarRange {
  let startHour = BASE_START_HOUR;
  let endHour = BASE_END_HOUR;

  // Expand if branch opening hours extend outside 8 AM - 8 PM
  for (const h of input.openingHours ?? []) {
    if (h.isClosed) continue;
    const open = parseClockMinutes(h.opensAt);
    const close = parseClockMinutes(h.closesAt);
    if (open !== null) {
      startHour = Math.min(startHour, Math.floor(open / 60));
    }
    if (close !== null) {
      endHour = Math.max(endHour, Math.ceil(close / 60));
    }
  }

  // Expand if any live appointment starts earlier or ends later
  for (const apt of input.appointments) {
    if (apt.status === 'cancelled') continue;
    const start = formatInBranchZone(apt.scheduledStartAt, input.timeZone);
    const end = formatInBranchZone(apt.scheduledEndAt, input.timeZone);
    startHour = Math.min(startHour, start.hour);
    const endHourNum = end.dateStr === start.dateStr ? end.hour + (end.minute > 0 ? 1 : 0) : 23;
    endHour = Math.max(endHour, endHourNum);
  }

  return buildCalendarRange(startHour, endHour);
}

/** ISO weekday (1 = Monday … 7 = Sunday, matching Postgres DB constraint) of a 'YYYY-MM-DD' civil date. */
export function isoDayOfCivilDate(civilDateStr: string): number {
  const [y, m, d] = civilDateStr.split('-').map(Number);
  const js = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)).getUTCDay();
  return js === 0 ? 7 : js;
}

export interface OpenInterval {
  openMinutes: number;
  closeMinutes: number;
}

export interface ResolvedDayHours {
  /** False when the branch has no opening-hours rows configured at all. */
  known: boolean;
  isClosed: boolean;
  /** Sorted, non-overlapping open windows in branch wall-clock minutes. */
  intervals: OpenInterval[];
}

/** Resolves a civil date's opening windows from the branch's rows using ISO weekday matching. */
export function resolveDayHours(
  openingHours: readonly CalendarOpeningHour[] | null | undefined,
  civilDateStr: string,
): ResolvedDayHours {
  if (!openingHours || openingHours.length === 0) {
    return { known: false, isClosed: false, intervals: [] };
  }
  const iso = isoDayOfCivilDate(civilDateStr);
  const intervals: OpenInterval[] = [];
  let foundMatchingDay = false;
  let isExplicitlyClosed = false;

  for (const h of openingHours) {
    if (h.dayOfWeek !== iso) continue;
    foundMatchingDay = true;
    if (h.isClosed) {
      isExplicitlyClosed = true;
      continue;
    }
    const openMinutes = parseClockMinutes(h.opensAt);
    const closeMinutes = parseClockMinutes(h.closesAt);
    if (openMinutes === null || closeMinutes === null || closeMinutes <= openMinutes) continue;
    intervals.push({ openMinutes, closeMinutes });
  }

  if (!foundMatchingDay) {
    return { known: false, isClosed: false, intervals: [] };
  }

  intervals.sort((a, b) => a.openMinutes - b.openMinutes);
  return {
    known: true,
    isClosed: isExplicitlyClosed || intervals.length === 0,
    intervals,
  };
}

/** True when a slot starting at `slotMinutes` on `dayStr` is earlier than now (5 min grace). */
export function isSlotInPast(
  dayStr: string,
  slotMinutes: number,
  now: { dateStr: string; hour: number; minute: number },
): boolean {
  if (dayStr < now.dateStr) return true;
  if (dayStr > now.dateStr) return false;
  return slotMinutes < now.hour * 60 + now.minute - 5;
}
