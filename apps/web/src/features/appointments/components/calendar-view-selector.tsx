'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@salon/ui';
import { Calendar, CalendarDays, ChevronDown, Columns2, Columns3 } from 'lucide-react';
import type { CalendarViewMode } from '../types';

interface CalendarViewSelectorProps {
  viewMode: CalendarViewMode;
  onViewModeChange: (mode: CalendarViewMode) => void;
}

const VIEW_OPTIONS: Array<{
  mode: CalendarViewMode;
  label: string;
  icon: typeof Calendar;
}> = [
  { mode: 'day', label: 'Day', icon: Calendar },
  { mode: '3day', label: '3 day', icon: Columns2 },
  { mode: 'week', label: 'Week', icon: Columns3 },
  { mode: 'month', label: 'Month', icon: CalendarDays },
];

export function CalendarViewSelector({ viewMode, onViewModeChange }: CalendarViewSelectorProps) {
  const currentOption = VIEW_OPTIONS.find((v) => v.mode === viewMode) || VIEW_OPTIONS[0];
  const CurrentIcon = currentOption.icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-btn border border-border bg-surface hover:bg-surface-faded text-primary transition-colors cursor-pointer shadow-sm shrink-0"
        >
          <CurrentIcon className="h-3.5 w-3.5 text-muted-foreground" />
          <span>{currentOption.label}</span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-40 p-1.5 rounded-card bg-surface border border-border shadow-lg space-y-0.5"
      >
        {VIEW_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const isActive = opt.mode === viewMode;
          return (
            <DropdownMenuItem
              key={opt.mode}
              onClick={() => onViewModeChange(opt.mode)}
              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-input text-xs font-semibold cursor-pointer ${
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-primary hover:bg-surface-faded'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{opt.label}</span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
