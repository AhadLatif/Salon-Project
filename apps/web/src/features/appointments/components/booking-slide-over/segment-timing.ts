import type { BookingSlideOverProps, DraftSegment } from './types';

export type ExistingAppointmentsList = NonNullable<BookingSlideOverProps['existingAppointments']>;

/**
 * Formats a 24-hour 'HH:mm' time string into clean 12-hour AM/PM format (e.g. '5:15pm', '12:30pm').
 */
export function formatTime24to12(timeStr: string): string {
  const [hStr = '0', mStr = '0'] = timeStr.split(':');
  const h = Number.parseInt(hStr, 10);
  const m = Number.parseInt(mStr, 10);
  const period = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')}${period}`;
}

/**
 * Formats duration minutes into human-readable label matching Fresha style (e.g. '40min', '1h', '1h 15min').
 */
export function formatDurationLabel(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}min`;
  if (h > 0) return `${h}h`;
  return `${m}min`;
}

/**
 * Preliminary client-side overlap check against already-loaded calendar appointments.
 * Server-side GiST exclusion and shift/hours guards remain authoritative on save.
 */
export function checkSegmentConflict(
  staffId: string,
  start: Date,
  durationMinutes: number,
  existingAppointments: ExistingAppointmentsList = [],
): boolean {
  if (!staffId) return false;
  const startMs = start.getTime();
  const endMs = startMs + durationMinutes * 60 * 1000;

  for (const apt of existingAppointments) {
    // Cancelled and no-show bookings free their allocated slot and must never cause conflict
    if (apt.status === 'cancelled' || apt.status === 'no_show') {
      continue;
    }
    for (const seg of apt.segments) {
      if (seg.staffMemberId === staffId) {
        const segStart = new Date(seg.startsAt).getTime();
        const segEnd = new Date(seg.endsAt).getTime();
        if (startMs < segEnd && endMs > segStart) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Recomputes sequential `startTime` and `hasConflict` for all draft segments
 * starting from `baseStartTime`, matching the backend `deriveSegmentTimes` contract (`FE-14`).
 */
export function recomputeSequentialDraftSegments(
  baseStartTime: Date,
  segments: readonly DraftSegment[],
  existingAppointments: ExistingAppointmentsList = [],
): DraftSegment[] {
  let cursorMs = baseStartTime.getTime();

  return segments.map((seg) => {
    const startTime = new Date(cursorMs);
    const durationMinutes =
      Number.isFinite(seg.durationMinutes) && seg.durationMinutes > 0 ? seg.durationMinutes : 30;
    cursorMs += durationMinutes * 60 * 1000;

    const hasConflict = checkSegmentConflict(
      seg.staffMemberId,
      startTime,
      durationMinutes,
      existingAppointments,
    );

    return {
      ...seg,
      durationMinutes,
      startTime,
      hasConflict,
    };
  });
}

/**
 * Computes the overall appointment base start time when segment at `editedIndex`
 * is moved to `desiredSegmentStartTime`, so all segments remain strictly sequential.
 */
export function deriveBaseStartTimeFromEditedSegment(
  segments: readonly DraftSegment[],
  editedIndex: number,
  desiredSegmentStartTime: Date,
): Date {
  let precedingMinutes = 0;
  for (let i = 0; i < editedIndex; i++) {
    const seg = segments[i];
    if (seg) {
      precedingMinutes += seg.durationMinutes;
    }
  }
  return new Date(desiredSegmentStartTime.getTime() - precedingMinutes * 60 * 1000);
}
