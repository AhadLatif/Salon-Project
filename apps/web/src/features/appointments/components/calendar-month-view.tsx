'use client';

import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { useMemo } from 'react';
import { useActiveBusiness } from '@/features/business/context';
import type { Appointment } from '../types';
import {
  formatBranchTimeDisplay,
  formatInBranchZone,
  normalizeTimeZone,
  toLocalCivilDateStr,
} from '../utils/branch-timezone';
import { useSwipeGesture } from './use-swipe-gesture';

interface CalendarMonthViewProps {
  selectedDate: Date;
  appointments: Appointment[];
  onCellClick: (date: Date, position?: { x: number; y: number }) => void;
  onAppointmentClick: (appointment: Appointment) => void;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function CalendarMonthView({
  selectedDate,
  appointments,
  onCellClick,
  onAppointmentClick,
  onSwipeLeft,
  onSwipeRight,
}: CalendarMonthViewProps) {
  const swipeHandlers = useSwipeGesture({ onSwipeLeft, onSwipeRight });
  const { activeBranch } = useActiveBusiness();
  const effectiveTimeZone = normalizeTimeZone(activeBranch?.timezone);

  // Calculate month day matrix
  const days = useMemo(() => {
    const monthStart = startOfMonth(selectedDate);
    const monthEnd = endOfMonth(selectedDate);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: startDate, end: endDate });
  }, [selectedDate]);

  return (
    <div
      {...swipeHandlers}
      className="flex flex-1 flex-col h-full bg-surface select-none overflow-hidden"
    >
      {/* Weekday Header Row */}
      <div className="grid grid-cols-7 border-b border-border bg-surface shrink-0">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="py-2.5 px-3 text-center text-xs font-bold text-muted-foreground uppercase tracking-wider border-r border-border/50 last:border-r-0"
          >
            <span className="hidden md:inline">{day}</span>
            <span className="md:hidden">{day.slice(0, 3)}</span>
          </div>
        ))}
      </div>

      {/* Month Days Grid */}
      <div className="grid grid-cols-7 flex-1 divide-x divide-y divide-border/60 overflow-y-auto">
        {days.map((day) => {
          const isCurrentMonth = isSameMonth(day, selectedDate);
          const isCurrentDay = isToday(day);

          // Find appointments on this civil day in the branch timezone
          const dayStr = toLocalCivilDateStr(day);
          const dayAppointments = appointments.filter((apt) => {
            const aptParts = formatInBranchZone(apt.scheduledStartAt, effectiveTimeZone);
            return aptParts.dateStr === dayStr;
          });

          // Sunday off-hours hatch pattern
          const isSunday = day.getDay() === 0;

          return (
            <div
              key={day.toISOString()}
              className={`relative min-h-[100px] p-2 flex flex-col justify-between transition-colors group ${
                isSunday
                  ? 'bg-[repeating-linear-gradient(45deg,transparent,transparent_8px,var(--color-surface-faded)_8px,var(--color-surface-faded)_16px)]'
                  : isCurrentMonth
                    ? 'bg-surface hover:bg-surface-faded/50'
                    : 'bg-surface-faded/30 text-muted-foreground'
              }`}
            >
              {/* Day background action for accessible keyboard & click navigation */}
              <button
                type="button"
                aria-label={`Select ${format(day, 'MMMM d, yyyy')}`}
                onClick={(e) => onCellClick(day, { x: e.clientX, y: e.clientY })}
                className="absolute inset-0 w-full h-full z-0 cursor-pointer focus:outline-none"
              />

              {/* Day Header */}
              <div className="relative z-10 pointer-events-none flex items-center justify-between">
                <span
                  className={`flex h-6 min-w-6 items-center justify-center rounded-full text-xs font-bold ${
                    isCurrentDay
                      ? 'bg-primary text-primary-foreground'
                      : isCurrentMonth
                        ? 'text-primary'
                        : 'text-muted-foreground'
                  }`}
                >
                  {day.getDate() === 1 ? format(day, 'MMM d') : day.getDate()}
                </span>

                {dayAppointments.length > 0 && (
                  <span className="text-3xs font-semibold text-muted-foreground">
                    {dayAppointments.length}
                  </span>
                )}
              </div>

              {/* Day Appointments Chips List */}
              <div className="relative z-10 flex-1 mt-1 space-y-1 overflow-hidden">
                {dayAppointments.slice(0, 3).map((apt) => (
                  <button
                    key={apt.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAppointmentClick(apt);
                    }}
                    className="w-full truncate text-left px-1.5 py-0.5 rounded text-3xs font-semibold bg-primary text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer block"
                  >
                    <span>
                      {formatBranchTimeDisplay(apt.scheduledStartAt, effectiveTimeZone)} •{' '}
                      {apt.customerName ||
                        (apt.bookingChannel === 'walk_in' ? 'Walk-In' : 'Booking')}
                    </span>
                  </button>
                ))}

                {dayAppointments.length > 3 && (
                  <span className="text-3xs font-semibold text-muted-foreground pl-1">
                    +{dayAppointments.length - 3} more
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
