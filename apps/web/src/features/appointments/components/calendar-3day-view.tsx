'use client';

import { addDays, format } from 'date-fns';
import { Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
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
  CALENDAR_HOUR_HEIGHT_PX,
  CALENDAR_PIXELS_PER_MINUTE,
  computeSelectedSlotBox,
  formatAxisHourLabel,
  layoutOverlappingAppointments,
  type ResolvedCalendarSlot,
  resolveSlotFromOffsetY,
  setElementHeight,
  setElementVerticalBounds,
} from '../utils/calendar-grid-math';
import { computeCalendarRange, isSlotInPast, resolveDayHours } from '../utils/calendar-range';
import { CalendarAppointmentCard } from './calendar-appointment-card';
import { CalendarColumnShading } from './calendar-column-shading';
import { CalendarStaffRightRail } from './calendar-staff-right-rail';
import { useSwipeGesture } from './use-swipe-gesture';

interface Calendar3DayViewProps {
  selectedDate: Date;
  staffMembers: CalendarStaffMember[];
  appointments: Appointment[];
  selectedStaffIds?: string[];
  onSelectStaffIds?: (ids: string[] | undefined) => void;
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

export function Calendar3DayView({
  selectedDate,
  staffMembers,
  appointments,
  selectedStaffIds,
  onSelectStaffIds,
  onAppointmentClick,
  onSlotClick,
  selectedSlot,
  onSwipeLeft,
  onSwipeRight,
}: Calendar3DayViewProps) {
  const [now, setNow] = useState<Date>(new Date());
  const [hoveredSlot, setHoveredSlot] = useState<{
    dayStr: string;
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

  // Update current time indicator every minute
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  // 3 consecutive days starting from selectedDate
  const days = useMemo(() => {
    return [selectedDate, addDays(selectedDate, 1), addDays(selectedDate, 2)];
  }, [selectedDate]);

  const handleColumnMouseMove = (dayStr: string, e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const slot = resolveSlotFromOffsetY(e.clientY - rect.top, range);
    setHoveredSlot((prev) =>
      prev?.dayStr === dayStr && prev.slot.slotIndex === slot.slotIndex ? prev : { dayStr, slot },
    );
  };

  const handleColumnClick = (dayStr: string, e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const fallbackOffsetY =
      hoveredSlot?.dayStr === dayStr ? hoveredSlot.slot.topPx : 2 * CALENDAR_HOUR_HEIGHT_PX;
    const offsetY = e.detail === 0 ? fallbackOffsetY : e.clientY - rect.top;
    const slot = resolveSlotFromOffsetY(offsetY, range);

    const clickedDate = new Date(branchWallTimeToUtcIso(dayStr, slot.timeStr, effectiveTimeZone));

    if (clickedDate.getTime() < Date.now() - 5 * 60 * 1000) {
      toast.info('Cannot book an appointment in the past.');
      return;
    }

    const pos = {
      x: rect.left,
      y: rect.top + slot.bottomPx + 4,
    };

    const staffId =
      selectedStaffIds && selectedStaffIds.length === 1 ? selectedStaffIds[0] : undefined;
    onSlotClick(staffId, clickedDate, pos);
  };

  const nowParts = formatInBranchZone(now, effectiveTimeZone);
  const currentMinutes = nowParts.hour * 60 + nowParts.minute;
  const showCurrentTimeLine =
    currentMinutes >= range.startMinutes && currentMinutes <= range.endMinutes;
  const currentTimeTop = (currentMinutes - range.startMinutes) * CALENDAR_PIXELS_PER_MINUTE;

  return (
    <div className="flex flex-1 h-full w-full overflow-hidden flex-row">
      <div
        {...swipeHandlers}
        className="flex flex-1 flex-col h-full bg-surface select-none overflow-x-auto overflow-y-auto scrollbar-thin"
      >
        {/* Sticky 3-Day Header */}
        <div className="sticky top-0 z-30 flex border-b border-border bg-surface shadow-sm shrink-0 min-w-max">
          <div className="sticky left-0 z-40 w-14 md:w-20 shrink-0 border-r border-border bg-surface p-2.5 text-center text-3xs font-semibold uppercase text-muted-foreground flex items-center justify-center">
            Time
          </div>

          <div className="flex flex-1 divide-x divide-border">
            {days.map((day) => {
              const dayStr = toLocalCivilDateStr(day);
              const isDayToday = dayStr === nowParts.dateStr;
              return (
                <div
                  key={day.toISOString()}
                  className={`flex flex-col items-center justify-center py-2.5 px-3 flex-1 min-w-[180px] md:min-w-[220px] ${
                    isDayToday ? 'bg-primary/5' : ''
                  }`}
                >
                  <span className="text-3xs font-semibold text-muted-foreground uppercase">
                    {format(day, 'EEE')}
                  </span>
                  <span
                    className={`flex h-6 min-w-6 items-center justify-center rounded-full text-xs font-bold mt-0.5 ${
                      isDayToday ? 'bg-primary text-primary-foreground' : 'text-primary'
                    }`}
                  >
                    {day.getDate()}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Main Grid: Sticky Time Axis + 3 Day Columns */}
        <div className="relative flex flex-1 min-w-max">
          {/* Sticky Left-0 Time Labels Column */}
          <div className="sticky left-0 z-20 w-14 md:w-20 shrink-0 border-r border-border bg-surface shadow-sm">
            {range.hours.map((hour) => (
              <div
                key={hour}
                className="h-[72px] relative flex items-start justify-end pr-2 border-t border-transparent"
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
          </div>

          {/* 3 Day Schedule Columns */}
          <div
            ref={(el) => setElementHeight(el, range.totalHeightPx)}
            className="relative flex flex-1 divide-x divide-border"
          >
            {/* Shared Horizontal Grid Lines (30 DOM nodes total) */}
            <div className="pointer-events-none absolute inset-0 z-0 flex flex-col">
              {range.hours.map((hour) => (
                <div key={hour} className="border-t border-border/60 relative h-[72px]">
                  <div className="absolute inset-x-0 border-t border-border/30 border-dashed top-1/2" />
                </div>
              ))}
            </div>

            {/* Render Each Day Column */}
            {days.map((day) => {
              const dayStr = toLocalCivilDateStr(day);
              const dayHours = resolveDayHours(activeBranch?.openingHours, dayStr);
              const isClosedDay = dayHours.isClosed;
              const isDayToday = dayStr === nowParts.dateStr;
              const dayLabel = format(day, 'EEE d');

              // Filter appointments for this civil day in branch timezone & optional staff filter (exclude cancelled per Fresha standard)
              const dayAppointments = appointments.filter((apt) => {
                if (apt.status === 'cancelled') return false;
                const aptParts = formatInBranchZone(apt.scheduledStartAt, effectiveTimeZone);
                if (aptParts.dateStr !== dayStr) return false;
                if (!selectedStaffIds || selectedStaffIds.length === 0) return true;
                const staffId = apt.segments[0]?.staffMemberId;
                return staffId && selectedStaffIds.includes(staffId);
              });

              const selectedSlotBox = computeSelectedSlotBox(
                selectedSlot,
                dayStr,
                effectiveTimeZone,
                range,
              );
              const hoveredForDay = hoveredSlot?.dayStr === dayStr ? hoveredSlot.slot : null;
              const hoveredMinutes = hoveredForDay
                ? hoveredForDay.hour * 60 + hoveredForDay.minute
                : null;
              const isHoveredPast =
                hoveredMinutes !== null && isSlotInPast(dayStr, hoveredMinutes, nowParts);

              return (
                <div
                  key={day.toISOString()}
                  className={`group relative flex-1 min-w-[180px] md:min-w-[220px] ${
                    isClosedDay
                      ? 'bg-[repeating-linear-gradient(45deg,transparent,transparent_8px,var(--color-surface-faded)_8px,var(--color-surface-faded)_16px)]'
                      : ''
                  }`}
                >
                  <CalendarColumnShading range={range} dayHours={dayHours} />
                  {/* Current Day Time Line Indicator */}
                  {isDayToday && showCurrentTimeLine && (
                    <div
                      ref={(el) => setElementVerticalBounds(el, currentTimeTop)}
                      className="pointer-events-none absolute inset-x-0 z-30 flex items-center"
                    >
                      <div className="w-full border-t border-danger/60" />
                      <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-danger text-white text-3xs font-bold -translate-x-2 shadow-sm shrink-0">
                        <span>{formatBranchTimeDisplay(now, effectiveTimeZone)}</span>
                      </div>
                    </div>
                  )}

                  {/* Active Selected Slot Highlight Block */}
                  {selectedSlotBox && (
                    <div
                      ref={(el) =>
                        setElementVerticalBounds(
                          el,
                          selectedSlotBox.topPx,
                          selectedSlotBox.heightPx,
                        )
                      }
                      className="absolute inset-x-0 z-25 border border-primary bg-primary/10 p-1 flex items-start shadow-sm animate-fade-in pointer-events-none"
                    >
                      <span className="text-3xs font-bold text-primary bg-surface px-1.5 py-0.5 rounded-xs leading-none border border-primary/30 shadow-sm">
                        {selectedSlotBox.label}
                      </span>
                    </div>
                  )}

                  {/* Lightweight Floating Hover Slot Preview */}
                  {hoveredForDay && (
                    <div
                      ref={(el) =>
                        setElementVerticalBounds(el, hoveredForDay.topPx, hoveredForDay.heightPx)
                      }
                      className={`pointer-events-none absolute inset-x-0 z-15 flex items-center justify-between px-2 border-y ${
                        isHoveredPast
                          ? 'bg-surface-faded/80 border-border'
                          : 'bg-primary/5 border-primary/20'
                      }`}
                    >
                      <span className="text-3xs font-semibold text-muted-foreground">
                        {hoveredForDay.label}
                      </span>
                      {isHoveredPast ? (
                        <span className="text-3xs font-semibold text-muted-foreground">Past</span>
                      ) : (
                        <Plus className="h-3 w-3 text-muted-foreground opacity-60" />
                      )}
                    </div>
                  )}

                  {/* Single Delegated Interactive Column Surface */}
                  <button
                    type="button"
                    onMouseMove={(e) => handleColumnMouseMove(dayStr, e)}
                    onMouseLeave={() => setHoveredSlot(null)}
                    onClick={(e) => handleColumnClick(dayStr, e)}
                    className={`absolute inset-0 z-10 h-full w-full border-0 bg-transparent p-0 text-left focus-visible:outline-none ${
                      isHoveredPast ? 'cursor-not-allowed' : 'cursor-pointer'
                    }`}
                    aria-label={`Schedule on ${dayLabel}`}
                  />

                  {/* Render Positioned Appointment Cards in Sub-Columns to Prevent Overlap */}
                  {layoutOverlappingAppointments(dayAppointments).map(
                    ({ item: apt, columnIndex, totalColumns }) => {
                      const aptStaff = staffMembers.find(
                        (s) => s.id === apt.segments[0]?.staffMemberId,
                      );
                      return (
                        <CalendarAppointmentCard
                          key={apt.id}
                          appointment={apt}
                          onClick={onAppointmentClick}
                          pixelsPerMinute={CALENDAR_PIXELS_PER_MINUTE}
                          startHour={range.startHour}
                          subColumnIndex={columnIndex}
                          totalSubColumns={totalColumns}
                          staffColor={aptStaff?.calendarColor}
                        />
                      );
                    },
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right-Side Staff Member Avatars Rail matching Fresha requirements */}
      <CalendarStaffRightRail
        staffMembers={staffMembers}
        selectedStaffIds={selectedStaffIds}
        onSelectStaffIds={onSelectStaffIds}
      />
    </div>
  );
}
