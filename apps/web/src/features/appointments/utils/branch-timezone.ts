/**
 * Branch civil timezone utilities for the Salon Calendar & Appointment workflows.
 *
 * All calendar queries, slot positioning, and reschedule modals operate in the
 * active branch's IANA timezone (falling back to 'UTC' when unspecified or invalid),
 * never mixing UTC date strings (`toISOString().split('T')[0]`) with browser-local
 * hours (`getHours()`).
 */

export interface BranchDateTimeParts {
  dateStr: string; // 'YYYY-MM-DD'
  timeStr: string; // 'HH:mm'
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const validTimeZoneCache = new Map<string, string>();

/**
 * Validates an IANA timezone identifier, falling back to 'UTC' if blank or unsupported.
 */
export function normalizeTimeZone(timeZone?: string | null): string {
  const candidate = timeZone?.trim();
  if (!candidate) return 'UTC';

  const cached = validTimeZoneCache.get(candidate);
  if (cached) return cached;

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    validTimeZoneCache.set(candidate, candidate);
    return candidate;
  } catch {
    validTimeZoneCache.set(candidate, 'UTC');
    return 'UTC';
  }
}

/**
 * Formats an instant (`Date` or ISO 8601 string) into civil date and 24h wall-time parts
 * in the specified branch timezone.
 */
export function formatInBranchZone(
  utcIsoOrDate: string | Date,
  timeZone?: string | null,
): BranchDateTimeParts {
  const tz = normalizeTimeZone(timeZone);
  const instant = typeof utcIsoOrDate === 'string' ? new Date(utcIsoOrDate) : utcIsoOrDate;

  if (Number.isNaN(instant.getTime())) {
    throw new Error(`Invalid date passed to formatInBranchZone: ${String(utcIsoOrDate)}`);
  }

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(instant);
  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;

  for (const part of parts) {
    if (part.type === 'year') year = Number.parseInt(part.value, 10);
    else if (part.type === 'month') month = Number.parseInt(part.value, 10);
    else if (part.type === 'day') day = Number.parseInt(part.value, 10);
    else if (part.type === 'hour') {
      const h = Number.parseInt(part.value, 10);
      hour = h === 24 ? 0 : h;
    } else if (part.type === 'minute') minute = Number.parseInt(part.value, 10);
    else if (part.type === 'second') second = Number.parseInt(part.value, 10);
  }

  const dateStr = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(
    day,
  ).padStart(2, '0')}`;
  const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  return {
    dateStr,
    timeStr,
    year,
    month,
    day,
    hour,
    minute,
    second,
  };
}

/**
 * Computes the timezone offset in milliseconds (`zonedWallAsUtcMs - instantMs`)
 * for `tz` at a given UTC epoch millisecond instant.
 * Positive for zones east of UTC (e.g. Asia/Karachi = +18,000,000),
 * negative for zones west of UTC (e.g. America/New_York = -14,400,000 / -18,000,000).
 */
function getZoneOffsetMs(instantMs: number, tz: string): number {
  const parts = formatInBranchZone(new Date(instantMs), tz);
  const msRemainder = ((instantMs % 1000) + 1000) % 1000;
  const zonedAsUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    msRemainder,
  );
  return zonedAsUtcMs - instantMs;
}

/**
 * Converts a branch civil date (`'YYYY-MM-DD'`) and wall-clock time (`'HH:mm'` or `'HH:mm:ss'`)
 * in `timeZone` into a canonical UTC ISO 8601 string (`...Z`).
 *
 * Uses two-pass offset refinement to handle DST transitions deterministically:
 * - On normal times and fall-back standard times, converges to the exact instant.
 * - On spring-forward non-existent gap times (e.g. 02:30 during US spring-forward),
 *   rolls forward using the pre-transition offset so the resulting UTC instant is valid.
 */
export function branchWallTimeToUtcIso(
  dateStr: string,
  timeStr: string,
  timeZone?: string | null,
  ms = 0,
): string {
  const tz = normalizeTimeZone(timeZone);
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!dateParts) {
    throw new Error(`Invalid civil date format "${dateStr}". Expected YYYY-MM-DD.`);
  }

  const timeParts = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(timeStr.trim());
  if (!timeParts) {
    throw new Error(`Invalid wall time format "${timeStr}". Expected HH:mm or HH:mm:ss.`);
  }

  const year = Number.parseInt(dateParts[1], 10);
  const month = Number.parseInt(dateParts[2], 10);
  const day = Number.parseInt(dateParts[3], 10);
  const hour = Number.parseInt(timeParts[1], 10);
  const minute = Number.parseInt(timeParts[2], 10);
  const second = timeParts[3] ? Number.parseInt(timeParts[3], 10) : 0;

  const wallAsUtcMs = Date.UTC(year, month - 1, day, hour, minute, second, ms);

  const offset1 = getZoneOffsetMs(wallAsUtcMs, tz);
  const candidate1 = wallAsUtcMs - offset1;

  const offset2 = getZoneOffsetMs(candidate1, tz);
  const candidate2 = wallAsUtcMs - offset2;

  if (candidate1 === candidate2) {
    return new Date(candidate1).toISOString();
  }

  // Verify whether candidate2 maps back to the requested civil wall time
  const check2 = formatInBranchZone(new Date(candidate2), tz);
  const targetTimeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  if (check2.dateStr === dateStr.trim() && check2.timeStr === targetTimeStr) {
    return new Date(candidate2).toISOString();
  }

  // Spring-forward gap: roll forward using pre-transition offset (candidate1)
  return new Date(candidate1).toISOString();
}

/**
 * Extracts a `'YYYY-MM-DD'` civil date string from a UI calendar `Date` object
 * using its local calendar fields (`getFullYear`, `getMonth`, `getDate`) so
 * non-UTC browsers never shift the selected calendar day via `toISOString()`.
 */
export function toLocalCivilDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Adds `deltaDays` to a `'YYYY-MM-DD'` civil date string using pure UTC calendar math.
 */
export function addCivilDays(civilDateStr: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(civilDateStr.trim());
  if (!match) {
    throw new Error(`Invalid civil date format "${civilDateStr}". Expected YYYY-MM-DD.`);
  }
  const y = Number.parseInt(match[1], 10);
  const m = Number.parseInt(match[2], 10);
  const d = Number.parseInt(match[3], 10);

  const next = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const ny = next.getUTCFullYear();
  const nm = String(next.getUTCMonth() + 1).padStart(2, '0');
  const nd = String(next.getUTCDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

/**
 * Computes the UTC ISO 8601 `startDate` (`00:00:00.000` in branch timezone) and
 * `endDate` (`23:59:59.999` in branch timezone) for a civil date range.
 *
 * Accepts either `(startCivilDateStr, numDays, timeZone)` or
 * `(startCivilDateStr, endCivilDateStr, timeZone)`.
 */
export function getBranchDayBoundsUtc(
  startCivilDateStr: string,
  endCivilDateStrOrNumDays: string | number,
  timeZone?: string | null,
): {
  startDate: string;
  endDate: string;
  startCivilDate: string;
  endCivilDate: string;
} {
  const startCivilDate = startCivilDateStr.trim();
  const endCivilDate =
    typeof endCivilDateStrOrNumDays === 'number'
      ? addCivilDays(startCivilDate, Math.max(1, endCivilDateStrOrNumDays) - 1)
      : endCivilDateStrOrNumDays.trim();

  const startDate = branchWallTimeToUtcIso(startCivilDate, '00:00:00', timeZone, 0);
  const endDate = branchWallTimeToUtcIso(endCivilDate, '23:59:59', timeZone, 999);

  return {
    startDate,
    endDate,
    startCivilDate,
    endCivilDate,
  };
}

/**
 * Formats an instant as a 12-hour time label (e.g. "9:30 AM") in the branch timezone.
 */
export function formatBranchTimeDisplay(
  utcIsoOrDate: string | Date,
  timeZone?: string | null,
): string {
  const tz = normalizeTimeZone(timeZone);
  const instant = typeof utcIsoOrDate === 'string' ? new Date(utcIsoOrDate) : utcIsoOrDate;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(instant);
}

/**
 * Formats an instant as a human-readable date label (e.g. "Sun, Oct 18, 2026") in the branch timezone.
 */
export function formatBranchDateDisplay(
  utcIsoOrDate: string | Date,
  timeZone?: string | null,
): string {
  const tz = normalizeTimeZone(timeZone);
  const instant = typeof utcIsoOrDate === 'string' ? new Date(utcIsoOrDate) : utcIsoOrDate;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(instant);
}
