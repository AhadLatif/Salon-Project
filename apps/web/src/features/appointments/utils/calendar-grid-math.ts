import type { Appointment } from '../types';
import { formatInBranchZone } from './branch-timezone';

export const CALENDAR_START_HOUR = 7; // 7:00 AM
export const CALENDAR_END_HOUR = 21; // 9:00 PM (21:00..21:45 inclusive)
export const CALENDAR_PIXELS_PER_MINUTE = 1.2;
export const CALENDAR_SLOT_MINUTES = 15;
export const CALENDAR_HOUR_HEIGHT_PX = 60 * CALENDAR_PIXELS_PER_MINUTE; // 72px
export const CALENDAR_SLOT_HEIGHT_PX = CALENDAR_SLOT_MINUTES * CALENDAR_PIXELS_PER_MINUTE; // 18px
export const CALENDAR_HOUR_COUNT = CALENDAR_END_HOUR - CALENDAR_START_HOUR + 1; // 15 hours (07:00..21:45)
export const CALENDAR_TOTAL_SLOTS = CALENDAR_HOUR_COUNT * (60 / CALENDAR_SLOT_MINUTES); // 60 slots

export const CALENDAR_HOURS: readonly number[] = Array.from(
  { length: CALENDAR_HOUR_COUNT },
  (_, i) => CALENDAR_START_HOUR + i,
);

export interface CalendarGridConfig {
  startHour?: number;
  endHour?: number;
  pixelsPerMinute?: number;
  slotMinutes?: number;
}

export interface ResolvedCalendarSlot {
  slotIndex: number;
  hour: number;
  minute: number;
  timeStr: string;
  label: string;
  topPx: number;
  bottomPx: number;
  heightPx: number;
}

export interface SelectedSlotBox {
  topPx: number;
  heightPx: number;
  label: string;
}

/**
 * Formats an hour and minute (24h) into a compact 12-hour label (e.g. "9:15am", "2:00pm").
 */
export function formatSlotTimeLabel(hour: number, minute: number): string {
  const period = hour >= 12 ? 'pm' : 'am';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const minStr = String(minute).padStart(2, '0');
  return `${hour12}:${minStr}${period}`;
}

/**
 * Formats an hour integer (0..23) for the sticky left time axis (e.g. "7 AM", "12 PM").
 */
export function formatAxisHourLabel(hour: number): string {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hour12: true,
  }).format(d);
}

/**
 * Resolves a vertical pixel offset (`offsetY`, relative to the top of a schedule column)
 * into a clamped 15-minute calendar slot and its pixel bounds.
 */
export function resolveSlotFromOffsetY(
  offsetY: number,
  config?: CalendarGridConfig,
): ResolvedCalendarSlot {
  const startHour = config?.startHour ?? CALENDAR_START_HOUR;
  const endHour = config?.endHour ?? CALENDAR_END_HOUR;
  const pixelsPerMinute = config?.pixelsPerMinute ?? CALENDAR_PIXELS_PER_MINUTE;
  const slotMinutes = config?.slotMinutes ?? CALENDAR_SLOT_MINUTES;

  const hourCount = endHour - startHour + 1;
  const slotsPerHour = Math.floor(60 / slotMinutes);
  const totalSlots = hourCount * slotsPerHour;
  const slotHeightPx = slotMinutes * pixelsPerMinute;

  const safeOffsetY = Number.isFinite(offsetY) ? offsetY : 0;
  const rawSlotIndex = Math.floor(safeOffsetY / slotHeightPx);
  const slotIndex = Math.max(0, Math.min(totalSlots - 1, rawSlotIndex));

  const totalMinutesFromStart = slotIndex * slotMinutes;
  const hour = startHour + Math.floor(totalMinutesFromStart / 60);
  const minute = totalMinutesFromStart % 60;
  const topPx = slotIndex * slotHeightPx;
  const bottomPx = topPx + slotHeightPx;
  const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  return {
    slotIndex,
    hour,
    minute,
    timeStr,
    label: formatSlotTimeLabel(hour, minute),
    topPx,
    bottomPx,
    heightPx: slotHeightPx,
  };
}

/**
 * Computes the vertical position and height of the active `selectedSlot` highlight block
 * in the branch's timezone (`effectiveTimeZone`), or returns `null` if `selectedSlot`
 * does not fall on `columnCivilDateStr`.
 */
export function computeSelectedSlotBox(
  selectedSlot:
    | { staffMemberId?: string; startTime: Date; durationMinutes?: number }
    | null
    | undefined,
  columnCivilDateStr: string,
  effectiveTimeZone: string,
  config?: CalendarGridConfig,
): SelectedSlotBox | null {
  if (!selectedSlot) return null;

  const startHour = config?.startHour ?? CALENDAR_START_HOUR;
  const pixelsPerMinute = config?.pixelsPerMinute ?? CALENDAR_PIXELS_PER_MINUTE;

  const parts = formatInBranchZone(selectedSlot.startTime, effectiveTimeZone);
  if (parts.dateStr !== columnCivilDateStr) {
    return null;
  }

  const minutesFromGridStart = parts.hour * 60 + parts.minute - startHour * 60;
  const topPx = Math.max(0, minutesFromGridStart * pixelsPerMinute);
  const durationMinutes = selectedSlot.durationMinutes || 30;
  const heightPx = Math.max(durationMinutes * pixelsPerMinute, 24);

  return {
    topPx,
    heightPx,
    label: formatSlotTimeLabel(parts.hour, parts.minute),
  };
}

/**
 * Positioned appointment descriptor with computed horizontal lane allocation.
 */
export interface PositionedAppointment<T = unknown> {
  item: T;
  columnIndex: number;
  totalColumns: number;
}

/**
 * Clusters overlapping appointments in a single schedule column and assigns discrete
 * horizontal sub-columns so overlapping cards render side-by-side without occluding each other.
 */
export function layoutOverlappingAppointments<
  T extends { scheduledStartAt: string; scheduledEndAt: string },
>(items: readonly T[]): PositionedAppointment<T>[] {
  if (items.length === 0) return [];

  const getItemEndMs = (item: T): number => {
    const startMs = new Date(item.scheduledStartAt).getTime();
    const segments = (item as unknown as { segments?: Array<{ durationMinutes?: number }> })
      .segments;
    const durationMinutes = segments?.reduce((acc, s) => acc + (s.durationMinutes || 30), 0) ?? 30;
    const computedEndMs = startMs + Math.max(durationMinutes, 15) * 60 * 1000;
    const rawEndMs = item.scheduledEndAt ? new Date(item.scheduledEndAt).getTime() : 0;
    return Math.max(rawEndMs, computedEndMs);
  };

  // Sort by start time ascending, then duration descending
  const sorted = [...items].sort((a, b) => {
    const startA = new Date(a.scheduledStartAt).getTime();
    const startB = new Date(b.scheduledStartAt).getTime();
    const diff = startA - startB;
    if (diff !== 0) return diff;
    return getItemEndMs(b) - getItemEndMs(a);
  });

  const clusters: T[][] = [];
  let currentCluster: T[] = [];
  let clusterEndMs = 0;

  for (const item of sorted) {
    const startMs = new Date(item.scheduledStartAt).getTime();
    const endMs = getItemEndMs(item);

    if (currentCluster.length === 0 || startMs < clusterEndMs) {
      currentCluster.push(item);
      clusterEndMs = Math.max(clusterEndMs, endMs);
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      clusterEndMs = endMs;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const result: PositionedAppointment<T>[] = [];

  for (const cluster of clusters) {
    const laneEndTimes: number[] = [];
    const clusterAssignments: Array<{ item: T; col: number }> = [];

    for (const item of cluster) {
      const startMs = new Date(item.scheduledStartAt).getTime();
      const endMs = getItemEndMs(item);

      let placedCol = -1;
      for (let i = 0; i < laneEndTimes.length; i++) {
        if (laneEndTimes[i] <= startMs) {
          placedCol = i;
          laneEndTimes[i] = endMs;
          break;
        }
      }
      if (placedCol === -1) {
        placedCol = laneEndTimes.length;
        laneEndTimes.push(endMs);
      }
      clusterAssignments.push({ item, col: placedCol });
    }

    const totalLanes = Math.max(1, laneEndTimes.length);
    for (const { item, col } of clusterAssignments) {
      result.push({
        item,
        columnIndex: col,
        totalColumns: totalLanes,
      });
    }
  }

  return result;
}

export function layoutAppointmentsByColumn(
  appointments: readonly Appointment[],
  getColumn: (appointment: Appointment) => string | undefined,
): Map<string, PositionedAppointment<Appointment>[]> {
  const groups = new Map<string, Appointment[]>();
  for (const appointment of appointments) {
    if (appointment.status === 'cancelled') continue;
    const column = getColumn(appointment);
    if (!column) continue;
    const group = groups.get(column);
    if (group) group.push(appointment);
    else groups.set(column, [appointment]);
  }

  return new Map(
    Array.from(groups, ([column, group]) => [column, layoutOverlappingAppointments(group)]),
  );
}

export function layoutAppointmentsByDay(
  appointments: readonly Appointment[],
  timeZone: string,
  selectedStaffIds?: readonly string[],
) {
  const staff = selectedStaffIds?.length ? new Set(selectedStaffIds) : null;
  return layoutAppointmentsByColumn(appointments, (appointment) => {
    const staffId = appointment.segments[0]?.staffMemberId;
    if (staff && (!staffId || !staff.has(staffId))) return undefined;
    return formatInBranchZone(appointment.scheduledStartAt, timeZone).dateStr;
  });
}

/**
 * Applies dynamic pixel vertical and horizontal bounds to an appointment card element
 * via its DOM ref callback, avoiding inline JSX style objects.
 */
export function setElementCardBounds(
  el: HTMLElement | null,
  topPx: number,
  heightPx: number,
  subColumnIndex = 0,
  totalSubColumns = 1,
): void {
  if (!el) return;
  el.style.top = `${topPx}px`;
  el.style.height = `${heightPx}px`;
  if (totalSubColumns > 1) {
    const widthPct = 100 / totalSubColumns;
    const leftPct = subColumnIndex * widthPct;
    el.style.left = `${leftPct}%`;
    el.style.width = `${widthPct}%`;
  } else {
    el.style.left = '0px';
    el.style.width = '100%';
  }
}

/** Applies a dynamic pixel height to an element via its ref callback (no inline JSX style). */
export function setElementHeight(el: HTMLElement | null, heightPx: number): void {
  if (!el) return;
  el.style.height = `${heightPx}px`;
}

/**
 * Applies dynamic pixel vertical positioning (`top` and optional `height`) to a
 * calendar overlay element via its DOM ref callback, avoiding inline JSX `style`
 * objects while supporting continuous minute-level coordinate placement.
 */
export function setElementVerticalBounds(
  el: HTMLElement | null,
  topPx: number,
  heightPx?: number,
): void {
  if (!el) return;
  el.style.top = `${topPx}px`;
  if (heightPx !== undefined) {
    el.style.height = `${heightPx}px`;
  }
}
