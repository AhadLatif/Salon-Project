'use client';

import { cn } from '@salon/ui';
import { CalendarX2, Clock } from 'lucide-react';
import { useMemo, useState } from 'react';
import { usePublicAvailability } from '../api';
import { branchDate, formatBranchTime } from '../booking-time';
import type { MarketplaceAvailableSlot } from '../types';

interface BookingSlotPickerProps {
  businessId: string;
  branchId: string;
  serviceId: string;
  additionalServiceIds?: string | undefined;
  timezone: string;
  staffMemberId?: string;
  initialStartsAt?: string | undefined;
  selectedSlot?: MarketplaceAvailableSlot | null;
  onSelectSlot: (slot: MarketplaceAvailableSlot | null) => void;
}

export function BookingSlotPicker({
  businessId,
  branchId,
  serviceId,
  additionalServiceIds,
  timezone,
  staffMemberId,
  initialStartsAt,
  selectedSlot,
  onSelectSlot,
}: BookingSlotPickerProps) {
  const today = branchDate(new Date(), timezone);
  const days = useMemo(() => {
    const list = [];
    const start = new Date(`${today}T12:00:00Z`);
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let i = 0; i < 14; i++) {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      list.push({
        idx: i,
        dateStr: d.toISOString().slice(0, 10),
        dayName: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : dayNames[d.getUTCDay()],
        dayNumber: d.getUTCDate(),
      });
    }
    return list;
  }, [today]);

  const [selectedDay, setSelectedDay] = useState(() => {
    const startsAt = selectedSlot?.startsAt ?? initialStartsAt;
    const savedDay = startsAt ? branchDate(new Date(startsAt), timezone) : today;
    return days.some((day) => day.dateStr === savedDay) ? savedDay : today;
  });

  // Fetch real-time available slots for the selected date
  const {
    data: slots,
    isLoading,
    isError,
  } = usePublicAvailability({
    businessId,
    branchId,
    serviceId,
    additionalServiceIds,
    date: selectedDay,
    staffMemberId,
  });

  // Only present slots that satisfy the 15-minute advance booking rule
  const displaySlots: MarketplaceAvailableSlot[] = useMemo(() => {
    if (!slots || slots.length === 0) return [];
    const minTimestamp = Date.now() + 15 * 60 * 1000;
    return slots.filter((slot) => {
      const ts = new Date(slot.startsAt).getTime();
      return !Number.isNaN(ts) && ts >= minTimestamp;
    });
  }, [slots]);

  return (
    <div className="space-y-6">
      {/* Horizontal Date Picker Strip (Matching Appointment-4.png) */}
      <div className="space-y-2">
        <span className="text-xs font-bold text-primary block">Select a date</span>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          {days.map((day) => {
            const isSelected = selectedDay === day.dateStr;
            return (
              <button
                key={day.dateStr}
                type="button"
                onClick={() => {
                  if (selectedDay === day.dateStr) return;
                  setSelectedDay(day.dateStr);
                  onSelectSlot(null);
                }}
                className={cn(
                  'flex flex-col items-center justify-center min-w-[64px] rounded-card p-2.5 text-center transition-colors cursor-pointer border select-none touch-manipulation',
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-border bg-surface text-muted-foreground hover:bg-surface-faded hover:text-primary',
                )}
              >
                <span className="text-3xs font-bold uppercase">{day.dayName}</span>
                <span className="text-base font-extrabold">{day.dayNumber}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Available Slots Grid (Matching Appointment-4.png) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-primary block">Pick a time</span>
          <span className="text-2xs text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" />
            <span>Local salon time</span>
          </span>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-12 rounded-input bg-surface-faded animate-pulse" />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-card border border-border bg-surface-faded p-5 text-center space-y-1">
            <p className="text-xs font-semibold text-primary">Unable to load times</p>
            <p className="text-2xs text-muted-foreground">
              Please try selecting another date or refresh the page.
            </p>
          </div>
        ) : displaySlots.length === 0 ? (
          <div className="rounded-card border border-border bg-surface-faded p-6 text-center space-y-1.5">
            <CalendarX2 className="h-5 w-5 text-muted-foreground mx-auto" />
            <p className="text-xs font-semibold text-primary">No available times on this day</p>
            <p className="text-2xs text-muted-foreground">
              Try selecting another date above to view open appointment slots.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {displaySlots.map((slot) => {
              const timeLabel = formatBranchTime(slot.startsAt, timezone);
              const isSelected =
                selectedSlot?.startsAt === slot.startsAt &&
                selectedSlot.staffMemberId === slot.staffMemberId;

              return (
                <button
                  key={`${slot.staffMemberId}-${slot.startsAt}`}
                  type="button"
                  onClick={() => onSelectSlot(slot)}
                  className={cn(
                    'flex h-12 items-center justify-center rounded-input border text-xs font-bold transition-colors cursor-pointer select-none touch-manipulation',
                    isSelected
                      ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                      : 'border-border bg-surface text-primary hover:bg-surface-faded',
                  )}
                >
                  {timeLabel}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
