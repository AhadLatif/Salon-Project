'use client';

import { addDays, format, isSameDay, isToday } from 'date-fns';
import { useMemo } from 'react';
import type { CalendarViewMode } from '../types';

interface CalendarMobileDateRailProps {
  selectedDate: Date;
  viewMode: CalendarViewMode;
  onSelectDate: (date: Date) => void;
}

export function CalendarMobileDateRail({
  selectedDate,
  viewMode,
  onSelectDate,
}: CalendarMobileDateRailProps) {
  // Compute visible date strip based on view mode
  const days = useMemo(() => {
    if (viewMode === '3day') {
      return [selectedDate, addDays(selectedDate, 1), addDays(selectedDate, 2)];
    }
    if (viewMode === 'day') {
      // Show 5 surrounding days [-2, -1, 0, +1, +2] centered on selectedDate
      return Array.from({ length: 5 }, (_, i) => addDays(selectedDate, i - 2));
    }
    if (viewMode === 'week') {
      return Array.from({ length: 7 }, (_, i) => addDays(selectedDate, i));
    }
    return [];
  }, [selectedDate, viewMode]);

  if (viewMode === 'month' || days.length === 0) return null;

  return (
    <div className="flex md:hidden items-center justify-around border-b border-border bg-surface px-3 py-2 shrink-0 select-none">
      {days.map((day) => {
        const isSelected = isSameDay(day, selectedDate);
        const isDayToday = isToday(day);

        return (
          <button
            key={day.toISOString()}
            type="button"
            onClick={() => onSelectDate(day)}
            className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-card transition-colors duration-150 cursor-pointer ${
              isSelected
                ? 'bg-surface-faded text-primary shadow-sm'
                : 'text-muted-foreground hover:text-primary hover:bg-surface-faded/50'
            }`}
          >
            {/* Number Circle matching Fresha Image 1 */}
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                isSelected
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : isDayToday
                    ? 'border border-primary text-primary'
                    : 'text-primary'
              }`}
            >
              {day.getDate()}
            </span>

            {/* Weekday Label */}
            <span
              className={`text-3xs font-semibold mt-1 tracking-tight ${
                isSelected ? 'text-primary font-bold' : 'text-muted-foreground'
              }`}
            >
              {format(day, 'EEE')}
            </span>
          </button>
        );
      })}
    </div>
  );
}
