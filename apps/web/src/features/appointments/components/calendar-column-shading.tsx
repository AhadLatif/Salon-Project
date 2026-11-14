import { CALENDAR_PIXELS_PER_MINUTE, setElementVerticalBounds } from '../utils/calendar-grid-math';
import type { CalendarRange, ResolvedDayHours } from '../utils/calendar-range';

interface CalendarColumnShadingProps {
  range: CalendarRange;
  dayHours: ResolvedDayHours;
}

/** Closed-hours treatment: diagonal hatch. This is the ONLY shading on the grid. */
const CLOSED_HATCH =
  'pointer-events-none absolute inset-x-0 z-5 bg-surface-faded/60 bg-[repeating-linear-gradient(45deg,transparent,transparent_6px,var(--color-gray-200)_6px,var(--color-gray-200)_7px)]';

/**
 * Hatches the parts of one day column that fall outside the branch's opening windows (before
 * opening, between split shifts, after closing). A closed day is hatched edge to edge. Past
 * time is deliberately NOT shaded: it is shown by the now-line and a "Past" hover state.
 */
export function CalendarColumnShading({ range, dayHours }: CalendarColumnShadingProps) {
  if (!dayHours.known) return null;

  const toPx = (minutes: number) =>
    Math.min(
      range.totalHeightPx,
      Math.max(0, (minutes - range.startMinutes) * CALENDAR_PIXELS_PER_MINUTE),
    );

  // Hatched gaps are the bands between open windows.
  const bands: Array<{ top: number; height: number }> = [];
  let cursor = 0;
  for (const { openMinutes, closeMinutes } of dayHours.intervals) {
    const openPx = toPx(openMinutes);
    if (openPx > cursor) bands.push({ top: cursor, height: openPx - cursor });
    cursor = Math.max(cursor, toPx(closeMinutes));
  }
  if (cursor < range.totalHeightPx) {
    bands.push({ top: cursor, height: range.totalHeightPx - cursor });
  }

  return (
    <>
      {bands.map((band) => (
        <div
          key={band.top}
          ref={(el) => setElementVerticalBounds(el, band.top, band.height)}
          className={CLOSED_HATCH}
        />
      ))}
    </>
  );
}
