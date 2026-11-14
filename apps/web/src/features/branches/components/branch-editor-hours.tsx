'use client';

import { Badge, Button, Switch, TimePicker } from '@salon/ui';
import { Clock, Copy } from 'lucide-react';
import { toast } from 'sonner';
import type { BranchOpeningHour } from '../types';
import { DAY_NAMES } from './branch-editor-schema';

interface BranchEditorHoursProps {
  openingHours: BranchOpeningHour[];
  onChange: (updatedHours: BranchOpeningHour[]) => void;
}

export function BranchEditorHours({ openingHours, onChange }: BranchEditorHoursProps) {
  function handleToggle(dayOfWeek: number, isClosed: boolean) {
    const updated = openingHours.map((h) => {
      if (h.dayOfWeek !== dayOfWeek) return h;
      if (isClosed) {
        return { ...h, isClosed: true, opensAt: null, closesAt: null };
      }
      return {
        ...h,
        isClosed: false,
        opensAt: h.opensAt || '09:00',
        closesAt: h.closesAt || '18:00',
      };
    });
    onChange(updated);
  }

  function handleTimeChange(dayOfWeek: number, field: 'opensAt' | 'closesAt', value: string) {
    const updated = openingHours.map((h) => {
      if (h.dayOfWeek !== dayOfWeek) return h;
      return { ...h, [field]: value };
    });
    onChange(updated);
  }

  function handleCopyMondayToWeekdays() {
    const monday = openingHours.find((h) => h.dayOfWeek === 1);
    if (!monday) return;

    const updated = openingHours.map((h) => {
      // Days 1 to 5 (Mon to Fri)
      if (h.dayOfWeek >= 1 && h.dayOfWeek <= 5) {
        return {
          ...h,
          isClosed: monday.isClosed,
          opensAt: monday.opensAt,
          closesAt: monday.closesAt,
        };
      }
      return h;
    });

    onChange(updated);
    toast.success('Monday hours copied to Monday–Friday');
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-primary" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Weekly Operating Hours
          </h4>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCopyMondayToWeekdays}
          className="rounded-btn text-xs font-semibold h-8 px-3 gap-1.5 border-border hover:bg-surface-faded cursor-pointer self-start sm:self-auto"
        >
          <Copy className="h-3.5 w-3.5 text-muted-foreground" />
          <span>Copy Mon to weekdays</span>
        </Button>
      </div>

      <div className="divide-y divide-border rounded-card border border-border bg-surface overflow-hidden shadow-sm">
        {openingHours.map((hour) => {
          const dayName = DAY_NAMES[hour.dayOfWeek - 1] ?? `Day ${hour.dayOfWeek}`;
          const isClosed = Boolean(hour.isClosed);

          return (
            <div
              key={hour.dayOfWeek}
              className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-3 text-xs hover:bg-surface-faded/30 transition-colors"
            >
              {/* Day info & Open/Closed switch */}
              <div className="flex items-center justify-between sm:justify-start gap-4 min-w-0 sm:min-w-[180px]">
                <div className="min-w-0 sm:w-24">
                  <span className="font-bold text-sm text-primary select-none">{dayName}</span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Switch
                    id={`day-switch-${hour.dayOfWeek}`}
                    checked={!isClosed}
                    onCheckedChange={(isOpen) => handleToggle(hour.dayOfWeek, !isOpen)}
                    aria-label={`${dayName} open status`}
                  />
                  <span
                    className={`text-xs font-medium w-11 select-none ${
                      isClosed ? 'text-muted-foreground' : 'text-primary font-semibold'
                    }`}
                  >
                    {!isClosed ? 'Open' : 'Closed'}
                  </span>
                </div>
              </div>

              {/* Time Pickers (when open) or Closed badge */}
              {!isClosed ? (
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:flex sm:items-center gap-2 w-full sm:w-auto sm:flex-1 sm:justify-end">
                  <div className="min-w-0 sm:w-40">
                    <TimePicker
                      value={hour.opensAt ? hour.opensAt.slice(0, 5) : '09:00'}
                      onChange={(val) => handleTimeChange(hour.dayOfWeek, 'opensAt', val)}
                      placeholder="Opening"
                      ariaLabel={`${dayName} opening time`}
                      showClear={false}
                      stepMinutes={15}
                      startHour={6}
                      endHour={23}
                    />
                  </div>

                  <span className="text-muted-foreground text-xs font-medium shrink-0 text-center px-0.5 select-none">
                    to
                  </span>

                  <div className="min-w-0 sm:w-40">
                    <TimePicker
                      value={hour.closesAt ? hour.closesAt.slice(0, 5) : '18:00'}
                      onChange={(val) => handleTimeChange(hour.dayOfWeek, 'closesAt', val)}
                      placeholder="Closing"
                      ariaLabel={`${dayName} closing time`}
                      showClear={false}
                      stepMinutes={15}
                      startHour={6}
                      endHour={23}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex sm:justify-end">
                  <Badge variant="secondary" className="text-2xs text-muted-foreground">
                    Closed all day
                  </Badge>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
