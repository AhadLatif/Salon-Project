'use client';

import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import * as React from 'react';
import { cn } from '../lib/utils';

export interface DatePickerProps {
  id?: string;
  value?: string | Date | null;
  onChange?: (dateString: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  minDate?: string | Date;
  maxDate?: string | Date;
  ariaLabel?: string;
  align?: 'start' | 'end';
  formatDisplay?: (date: Date) => string;
  showClear?: boolean;
}

function toIsoDateString(input?: string | Date | null): string | null {
  if (!input) return null;
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    const y = input.getFullYear();
    const m = String(input.getMonth() + 1).padStart(2, '0');
    const d = String(input.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
  if (!match) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Select date...',
  className,
  disabled = false,
  minDate,
  maxDate,
  ariaLabel = 'Choose date',
  align = 'start',
  formatDisplay,
  showClear = true,
}: DatePickerProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  const minIso = React.useMemo(() => toIsoDateString(minDate), [minDate]);
  const maxIso = React.useMemo(() => toIsoDateString(maxDate), [maxDate]);

  // Parse initial selected date
  const parsedSelectedDate = React.useMemo(() => {
    const iso = toIsoDateString(value);
    if (!iso) return null;
    const [year, month, day] = iso.split('-').map(Number);
    if (!year || !month || !day) return null;
    return new Date(year, month - 1, day);
  }, [value]);

  // View state: current month and year in calendar view
  const [viewDate, setViewDate] = React.useState<Date>(parsedSelectedDate || new Date());

  // Keep viewDate in sync when value changes from outside
  React.useEffect(() => {
    if (parsedSelectedDate) {
      setViewDate(parsedSelectedDate);
    }
  }, [parsedSelectedDate]);

  const viewYear = viewDate.getFullYear();
  const viewMonth = viewDate.getMonth();

  const buildDayIso = (day: number, monthOffset = 0): string => {
    const targetDate = new Date(viewYear, viewMonth + monthOffset, day);
    const y = targetDate.getFullYear();
    const m = String(targetDate.getMonth() + 1).padStart(2, '0');
    const d = String(targetDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const isIsoDisabled = (isoDate: string): boolean => {
    if (minIso && isoDate < minIso) return true;
    if (maxIso && isoDate > maxIso) return true;
    return false;
  };

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewDate(new Date(viewYear, viewMonth - 1, 1));
  };

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewDate(new Date(viewYear, viewMonth + 1, 1));
  };

  const handleSelectIso = (isoDate: string) => {
    if (isIsoDisabled(isoDate)) return;
    onChange?.(isoDate);
    setIsOpen(false);
  };

  const handleSelectToday = (e: React.MouseEvent) => {
    e.stopPropagation();
    const todayIso = toIsoDateString(new Date());
    if (todayIso && !isIsoDisabled(todayIso)) {
      onChange?.(todayIso);
      setIsOpen(false);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange?.('');
    setIsOpen(false);
  };

  // Calendar math
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay(); // 0 = Sun
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

  const prevMonthDays = Array.from(
    { length: firstDayOfWeek },
    (_, i) => daysInPrevMonth - firstDayOfWeek + i + 1,
  );
  const currentMonthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const totalShown = prevMonthDays.length + currentMonthDays.length;
  const remainingSlots = (7 - (totalShown % 7)) % 7;
  const nextMonthDays = Array.from({ length: remainingSlots }, (_, i) => i + 1);

  const monthYearLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(viewDate);

  const displayValue = parsedSelectedDate
    ? formatDisplay
      ? formatDisplay(parsedSelectedDate)
      : new Intl.DateTimeFormat('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }).format(parsedSelectedDate)
    : '';

  const today = new Date();
  const isViewingCurrentMonth = today.getFullYear() === viewYear && today.getMonth() === viewMonth;
  const todayDate = today.getDate();

  const isDaySelected = (day: number) => {
    if (!parsedSelectedDate) return false;
    return (
      parsedSelectedDate.getFullYear() === viewYear &&
      parsedSelectedDate.getMonth() === viewMonth &&
      parsedSelectedDate.getDate() === day
    );
  };

  return (
    <DropdownMenuPrimitive.Root
      open={disabled ? false : isOpen}
      onOpenChange={(next) => {
        if (!disabled) setIsOpen(next);
      }}
    >
      <div
        className={cn(
          'flex h-10 w-full items-center justify-between rounded-input border border-border bg-surface px-3 py-2 text-xs font-medium text-primary shadow-sm hover:bg-surface-faded transition-colors duration-150',
          disabled && 'cursor-not-allowed opacity-50',
          className,
        )}
      >
        <DropdownMenuPrimitive.Trigger asChild disabled={disabled}>
          <button
            type="button"
            id={id}
            disabled={disabled}
            className="flex-1 flex items-center justify-between text-left bg-transparent border-none p-0 focus:outline-none cursor-pointer disabled:cursor-not-allowed min-w-0"
            aria-label={ariaLabel}
            aria-expanded={isOpen}
          >
            <span className={cn('truncate', !displayValue && 'text-muted-foreground')}>
              {displayValue || placeholder}
            </span>
            <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground opacity-70 ml-1.5" />
          </button>
        </DropdownMenuPrimitive.Trigger>

        {displayValue && !disabled && showClear && (
          <button
            type="button"
            onClick={handleClear}
            className="ml-1.5 inline-flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-surface-faded hover:text-primary transition-colors cursor-pointer border-none bg-transparent shrink-0"
            title="Clear date"
            aria-label="Clear date"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.Content
          align={align}
          sideOffset={6}
          collisionPadding={8}
          onCloseAutoFocus={(e) => e.preventDefault()}
          className="z-50 w-[min(18.5rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-card border border-border bg-surface p-3.5 shadow-lg data-[state=open]:animate-popover-in data-[state=closed]:animate-popover-out select-none outline-none"
        >
          {/* Calendar Header */}
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <span className="text-xs font-bold text-primary">{monthYearLabel}</span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-faded hover:text-primary transition-colors cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-faded hover:text-primary transition-colors cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Weekday Names */}
          <div className="grid grid-cols-7 pt-2 pb-1 text-center text-3xs font-semibold text-muted-foreground uppercase">
            <span>Su</span>
            <span>Mo</span>
            <span>Tu</span>
            <span>We</span>
            <span>Th</span>
            <span>Fr</span>
            <span>Sa</span>
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 pt-1 text-center">
            {prevMonthDays.map((d) => {
              const iso = buildDayIso(d, -1);
              const dayDisabled = isIsoDisabled(iso);
              return (
                <button
                  key={`prev-${d}`}
                  type="button"
                  disabled={dayDisabled}
                  onClick={() => handleSelectIso(iso)}
                  className="flex h-8 w-8 items-center justify-center rounded-pill text-xs text-gray-400 opacity-40 hover:bg-surface-faded hover:opacity-80 disabled:opacity-20 disabled:cursor-not-allowed transition-colors mx-auto cursor-pointer"
                >
                  {d}
                </button>
              );
            })}

            {currentMonthDays.map((d) => {
              const iso = buildDayIso(d, 0);
              const dayDisabled = isIsoDisabled(iso);
              const selected = isDaySelected(d);
              const isCurrentDay = isViewingCurrentMonth && d === todayDate;

              return (
                <button
                  key={`day-${d}`}
                  type="button"
                  disabled={dayDisabled}
                  aria-selected={selected}
                  aria-current={isCurrentDay ? 'date' : undefined}
                  onClick={() => handleSelectIso(iso)}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-pill text-xs font-medium transition-[color,background-color] duration-150 ease-out mx-auto cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed',
                    selected
                      ? 'bg-primary text-primary-foreground font-bold shadow-sm'
                      : isCurrentDay
                        ? 'font-bold text-primary underline hover:bg-surface-faded'
                        : 'text-primary hover:bg-surface-faded',
                  )}
                >
                  {d}
                </button>
              );
            })}

            {nextMonthDays.map((d) => {
              const iso = buildDayIso(d, 1);
              const dayDisabled = isIsoDisabled(iso);
              return (
                <button
                  key={`next-${d}`}
                  type="button"
                  disabled={dayDisabled}
                  onClick={() => handleSelectIso(iso)}
                  className="flex h-8 w-8 items-center justify-center rounded-pill text-xs text-gray-400 opacity-40 hover:bg-surface-faded hover:opacity-80 disabled:opacity-20 disabled:cursor-not-allowed transition-colors mx-auto cursor-pointer"
                >
                  {d}
                </button>
              );
            })}
          </div>

          {/* Bottom Bar: Today & Close */}
          <div className="flex items-center justify-between border-t border-border mt-3 pt-2">
            <button
              type="button"
              onClick={handleSelectToday}
              className="rounded-btn px-2.5 py-1 text-xs font-semibold text-primary hover:bg-surface-faded transition-colors cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-btn px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-primary transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </DropdownMenuPrimitive.Content>
      </DropdownMenuPrimitive.Portal>
    </DropdownMenuPrimitive.Root>
  );
}
