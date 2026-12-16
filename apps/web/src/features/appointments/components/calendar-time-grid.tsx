'use client';

import { ChevronDown, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useActiveBusiness } from '@/features/business/context';
import type { Appointment, CalendarStaffMember } from '../types';
import {
  branchWallTimeToUtcIso,
  formatBranchTimeDisplay,
  formatInBranchZone,
  normalizeTimeZone,
  toLocalCivilDateStr,
} from '../utils/branch-timezone';
import {
  CALENDAR_PIXELS_PER_MINUTE,
  computeSelectedSlotBox,
  formatAxisHourLabel,
  layoutAppointmentsByColumn,
  type ResolvedCalendarSlot,
  resolveSlotFromOffsetY,
  setElementHeight,
  setElementVerticalBounds,
} from '../utils/calendar-grid-math';
import { computeCalendarRange, resolveDayHours } from '../utils/calendar-range';
import { CalendarAppointmentCard } from './calendar-appointment-card';
import { CalendarColumnShading } from './calendar-column-shading';
import { useCalendarKeyboardSlot } from './use-calendar-keyboard-slot';
import { useSwipeGesture } from './use-swipe-gesture';

interface CalendarTimeGridProps {
  selectedDate: Date;
  staffMembers: CalendarStaffMember[];
  appointments: Appointment[];
  selectedStaffIds?: string[];
  onAppointmentClick: (appointment: Appointment) => void;
  onSlotClick: (
    staffMemberId: string | undefined,
    startTime: Date,
    position?: { x: number; y: number },
  ) => void;
  selectedSlot?: { staffMemberId?: string; startTime: Date; durationMinutes?: number } | null;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
}

export function CalendarTimeGrid({
  selectedDate,
  staffMembers,
  appointments,
  selectedStaffIds,
  onAppointmentClick,
  onSlotClick,
  selectedSlot,
  onSwipeLeft,
  onSwipeRight,
}: CalendarTimeGridProps) {
  const [now, setNow] = useState<Date>(new Date());
  const [hoveredSlot, setHoveredSlot] = useState<{
    columnId: string;
    slot: ResolvedCalendarSlot;
  } | null>(null);
  const { activeBranch } = useActiveBusiness();
  const effectiveTimeZone = normalizeTimeZone(activeBranch?.timezone);
  const swipeHandlers = useSwipeGesture({ onSwipeLeft, onSwipeRight });
  const range = useMemo(
    () =>
      computeCalendarRange({
        openingHours: activeBranch?.openingHours,
        appointments,
        timeZone: effectiveTimeZone,
      }),
    [activeBranch?.openingHours, appointments, effectiveTimeZone],
  );

  const keyboard = useCalendarKeyboardSlot(range, effectiveTimeZone);

  // Update current time indicator every minute
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const selectedCivilDateStr = toLocalCivilDateStr(selectedDate);
  const nowParts = formatInBranchZone(now, effectiveTimeZone);
  const isToday = selectedCivilDateStr === nowParts.dateStr;
  const currentMinutes = nowParts.hour * 60 + nowParts.minute;
  const showCurrentTimeLine =
    isToday && currentMinutes >= range.startMinutes && currentMinutes <= range.endMinutes;
  const currentTimeTop = (currentMinutes - range.startMinutes) * CALENDAR_PIXELS_PER_MINUTE;

  const dayHours = useMemo(
    () => resolveDayHours(activeBranch?.openingHours, selectedCivilDateStr),
    [activeBranch?.openingHours, selectedCivilDateStr],
  );

  // Filter columns according to selectedStaffIds
  const columns = useMemo(() => {
    if (!selectedStaffIds || selectedStaffIds.length === 0) {
      return staffMembers.length > 0
        ? staffMembers
        : [{ id: 'general', displayName: 'Main Station', jobTitle: 'General Calendar' }];
    }
    const filtered = staffMembers.filter((s) => selectedStaffIds.includes(s.id));
    return filtered.length > 0 ? filtered : staffMembers;
  }, [staffMembers, selectedStaffIds]);

  const appointmentLayouts = useMemo(() => {
    const columnIds = new Set(columns.map(({ id }) => id));
    return layoutAppointmentsByColumn(appointments, (appointment) => {
      const staffId = appointment.segments[0]?.staffMemberId;
      if (staffId && columnIds.has(staffId)) return staffId === 'general' ? undefined : staffId;
      return columnIds.has('general') ? 'general' : undefined;
    });
  }, [appointments, columns]);

  const handleColumnMouseMove = (columnId: string, e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const slot = resolveSlotFromOffsetY(e.clientY - rect.top, range);
    setHoveredSlot((prev) =>
      prev?.columnId === columnId && prev.slot.slotIndex === slot.slotIndex
        ? prev
        : { columnId, slot },
    );
  };

  const handleColumnClick = (staffId: string, e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const slot =
      e.detail === 0
        ? keyboard.selectedSlot(staffId, selectedCivilDateStr)
        : resolveSlotFromOffsetY(e.clientY - rect.top, range);
    if (!slot) return;

    const clickedDate = new Date(
      branchWallTimeToUtcIso(selectedCivilDateStr, slot.timeStr, effectiveTimeZone),
    );

    // Disallow scheduling in the past (Fresha standard)
    if (clickedDate.getTime() < Date.now() - 5 * 60 * 1000) {
      return;
    }

    const pos = {
      x: rect.left,
      y: rect.top + slot.bottomPx + 4,
    };
    onSlotClick(staffId === 'general' ? undefined : staffId, clickedDate, pos);
  };

  const _formatCurrentTime = (d: Date) => formatBranchTimeDisplay(d, effectiveTimeZone);

  const selectedSlotBox = computeSelectedSlotBox(
    selectedSlot,
    selectedCivilDateStr,
    effectiveTimeZone,
    range,
  );

  return (
    <div
      {...swipeHandlers}
      data-calendar-scroll
      className="flex flex-1 flex-col overflow-x-auto overflow-y-auto bg-surface select-none scrollbar-thin"
    >
      <p role="status" className="sr-only">
        {keyboard.selection ? resolveSlotFromOffsetY(keyboard.selection.offset, range).label : ''}
      </p>
      {/* Sticky Staff Column Headers */}
      <div className="sticky top-0 z-30 flex border-b border-border bg-surface shadow-sm shrink-0 min-w-max">
        {/* Sticky top-left corner Time header */}
        <div className="sticky left-0 z-40 w-14 md:w-20 shrink-0 border-r border-border bg-surface p-2 text-center text-3xs font-semibold uppercase text-muted-foreground flex items-center justify-center">
          Time
        </div>

        <div className="flex flex-1 divide-x divide-border">
          {columns.map((staff) => {
            const initials = staff.displayName
              .trim()
              .split(' ')
              .map((w) => w.charAt(0))
              .slice(0, 2)
              .join('')
              .toUpperCase();

            return (
              <div
                key={staff.id}
                className="flex flex-col items-center justify-center py-2.5 px-3 md:px-4 flex-1 min-w-[150px] md:min-w-[200px]"
              >
                <div className="flex h-9 w-9 md:h-10 md:w-10 items-center justify-center rounded-full bg-surface-faded border border-border text-primary text-xs font-bold shadow-sm">
                  {initials}
                </div>
                <div className="flex items-center gap-1 mt-1.5 cursor-pointer hover:opacity-80 transition-opacity">
                  <h3 className="truncate text-xs font-bold text-primary">{staff.displayName}</h3>
                  <ChevronDown className="h-3 w-3 text-muted-foreground" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Grid Viewport */}
      <div className="relative flex flex-1 min-h-[600px] min-w-max">
        {/* Sticky Time Labels Column with unclipped labels */}
        <div className="sticky left-0 z-20 w-14 md:w-20 shrink-0 border-r border-border bg-surface shadow-sm">
          {range.hours.map((hour) => (
            <div
              key={hour}
              className="h-[72px] relative flex items-start justify-end pr-2 md:pr-3 border-t border-transparent"
            >
              <span
                className={`text-3xs font-semibold text-muted-foreground ${
                  hour === range.startHour ? 'translate-y-1' : '-translate-y-1/2'
                }`}
              >
                {formatAxisHourLabel(hour)}
              </span>
            </div>
          ))}

          {/* Time axis subtle current-time dot indicator (confined to time gutter) */}
          {showCurrentTimeLine && (
            <div
              ref={(el) => setElementVerticalBounds(el, currentTimeTop)}
              className="pointer-events-none absolute right-0 z-30 flex items-center justify-end -translate-y-1/2 pr-0.5"
            >
              <span className="flex h-2 w-2 rounded-full bg-primary" />
            </div>
          )}
        </div>

        {/* Staff Columns & Appointments */}
        <div
          ref={(el) => setElementHeight(el, range.totalHeightPx)}
          className="relative flex flex-1 divide-x divide-border"
        >
          {/* Shared Horizontal Grid Lines (30 DOM nodes total regardless of column count) */}
          <div className="pointer-events-none absolute inset-0 z-0 flex flex-col">
            {range.hours.map((hour) => (
              <div key={hour} className="border-t border-border/60 relative h-[72px]">
                <div className="absolute inset-x-0 border-t border-border/30 border-dashed top-1/2" />
              </div>
            ))}
          </div>

          {/* Subtle time guide line (replaces harsh red line) */}
          {showCurrentTimeLine && (
            <div
              ref={(el) => setElementVerticalBounds(el, currentTimeTop)}
              className="pointer-events-none absolute inset-x-0 z-10 flex items-center border-t border-border/60"
            />
          )}

          {/* Individual Staff Schedule Columns */}
          {columns.map((staff) => {
            const isSelectedSlotColumn =
              Boolean(selectedSlotBox) &&
              (selectedSlot?.staffMemberId === staff.id ||
                (!selectedSlot?.staffMemberId && staff.id === columns[0]?.id));

            const keyboardSlot = keyboard.selectedSlot(staff.id, selectedCivilDateStr);
            const hoveredForColumn =
              keyboard.selection?.columnId === staff.id
                ? keyboardSlot
                : hoveredSlot?.columnId === staff.id
                  ? hoveredSlot.slot
                  : null;

            return (
              <div
                key={staff.id}
                className={`group relative flex-1 min-w-[200px] ${
                  dayHours.isClosed
                    ? 'bg-[repeating-linear-gradient(45deg,transparent,transparent_8px,var(--color-surface-faded)_8px,var(--color-surface-faded)_16px)]'
                    : ''
                }`}
              >
                <CalendarColumnShading range={range} dayHours={dayHours} />
                {/* Active Selected Slot Highlight Block */}
                {isSelectedSlotColumn && selectedSlotBox && (
                  <div
                    ref={(el) =>
                      setElementVerticalBounds(el, selectedSlotBox.topPx, selectedSlotBox.heightPx)
                    }
                    className="absolute inset-x-0 z-25 border border-primary bg-primary/10 p-1 flex items-start shadow-sm animate-fade-in pointer-events-none"
                  >
                    <span className="text-3xs font-bold text-primary bg-surface px-1.5 py-0.5 rounded-xs leading-none border border-primary/30">
                      {selectedSlotBox.label}
                    </span>
                  </div>
                )}

                {/* Lightweight Floating Hover Slot Preview (at most 1 node in active column) */}
                {hoveredForColumn && (
                  <div
                    ref={(el) =>
                      setElementVerticalBounds(
                        el,
                        hoveredForColumn.topPx,
                        hoveredForColumn.heightPx,
                      )
                    }
                    className="pointer-events-none absolute inset-x-0 z-15 flex items-center justify-between px-2 bg-primary/5 border-y border-primary/20"
                  >
                    <span className="text-3xs font-semibold text-muted-foreground">
                      {hoveredForColumn.label}
                    </span>
                    <Plus className="h-3 w-3 text-muted-foreground opacity-60" />
                  </div>
                )}

                {/* Single Delegated Interactive Column Surface (replaces 60 buttons + 60 SVGs) */}
                <button
                  type="button"
                  onMouseMove={(e) => handleColumnMouseMove(staff.id, e)}
                  onMouseLeave={() => setHoveredSlot(null)}
                  onClick={(e) => handleColumnClick(staff.id, e)}
                  onFocus={(e) => {
                    if (e.currentTarget.matches(':focus-visible'))
                      keyboard.focusColumn(staff.id, selectedCivilDateStr);
                  }}
                  onBlur={keyboard.clearSelection}
                  onKeyDown={(e) => keyboard.onKeyDown(e, staff.id, selectedCivilDateStr)}
                  aria-description={
                    keyboardSlot
                      ? `Selected time ${keyboardSlot.label}. Use Up and Down to choose a time. Press Enter for booking actions.`
                      : 'No future times in this column.'
                  }
                  className="absolute inset-0 z-10 h-full w-full cursor-pointer border-0 bg-transparent p-0 text-left focus-visible:outline-none"
                  aria-label={`Schedule with ${staff.displayName}`}
                />

                {/* Render Positioned Appointment Cards in Sub-Columns to Prevent Overlap */}
                {appointmentLayouts
                  .get(staff.id)
                  ?.map(({ item: apt, columnIndex, totalColumns }) => (
                    <CalendarAppointmentCard
                      key={apt.id}
                      appointment={apt}
                      onClick={onAppointmentClick}
                      pixelsPerMinute={CALENDAR_PIXELS_PER_MINUTE}
                      startHour={range.startHour}
                      subColumnIndex={columnIndex}
                      totalSubColumns={totalColumns}
                      staffColor={staff.calendarColor}
                    />
                  ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export { CalendarTimeGrid as CalendarDayView };
