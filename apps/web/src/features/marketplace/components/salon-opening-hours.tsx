'use client';

import { cn } from '@salon/ui';
import type { MarketplaceOpeningHour } from '../types';

interface SalonOpeningHoursProps {
  hours?: MarketplaceOpeningHour[];
}

const DAY_NAMES_BY_ISO: Record<number, string> = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
  7: 'Sunday',
  0: 'Sunday',
};

function formatTime24to12(timeStr: string | null | undefined, fallback: string): string {
  if (!timeStr) return fallback;
  const parts = timeStr.split(':');
  const hourNum = Number(parts[0]);
  const minNum = Number(parts[1] ?? 0);
  if (Number.isNaN(hourNum) || Number.isNaN(minNum)) return timeStr;
  const period = hourNum >= 12 ? 'PM' : 'AM';
  const hour12 = hourNum % 12 || 12;
  const mins = String(minNum).padStart(2, '0');
  return `${hour12}:${mins} ${period}`;
}

export function SalonOpeningHours({ hours = [] }: SalonOpeningHoursProps) {
  // JS getDay(): 0 = Sunday .. 6 = Saturday -> ISO dayOfWeek: 1 = Monday .. 7 = Sunday
  const jsDay = new Date().getDay();
  const currentIsoDay = jsDay === 0 ? 7 : jsDay;

  const sortedHours = [...hours].sort((a, b) => {
    const da = a.dayOfWeek === 0 ? 7 : a.dayOfWeek;
    const db = b.dayOfWeek === 0 ? 7 : b.dayOfWeek;
    return da - db;
  });

  return (
    <div className="space-y-3">
      <h3 className="text-base font-bold text-primary">Opening times</h3>

      <div className="rounded-card border border-border bg-surface p-4 shadow-sm divide-y divide-border/60">
        {sortedHours.map((h) => {
          const normalizedDay = h.dayOfWeek === 0 ? 7 : h.dayOfWeek;
          const isToday = normalizedDay === currentIsoDay;
          const dayName = DAY_NAMES_BY_ISO[normalizedDay] || `Day ${h.dayOfWeek}`;

          return (
            <div
              key={h.id || h.dayOfWeek}
              className={cn(
                'flex items-center justify-between py-2 text-xs',
                isToday ? 'font-bold text-primary' : 'text-muted-foreground',
              )}
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn('h-2 w-2 rounded-full', h.isClosed ? 'bg-gray-300' : 'bg-success')}
                />
                <span>{dayName}</span>
                {isToday && (
                  <span className="text-3xs bg-primary/10 text-primary px-1.5 py-0.5 rounded-pill uppercase">
                    Today
                  </span>
                )}
              </div>

              <span>
                {h.isClosed
                  ? 'Closed'
                  : `${formatTime24to12(h.opensAt, '9:00 AM')} - ${formatTime24to12(h.closesAt, '6:00 PM')}`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
