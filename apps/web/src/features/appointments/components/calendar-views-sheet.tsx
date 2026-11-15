'use client';

import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import {
  Calendar,
  CalendarClock,
  CalendarDays,
  ChevronRight,
  Columns2,
  Columns3,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { CalendarViewMode } from '../types';

interface CalendarViewsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  viewMode: CalendarViewMode;
  onViewModeChange: (mode: CalendarViewMode) => void;
  onOpenFilters?: () => void;
}

const VIEW_CARDS: Array<{
  mode: CalendarViewMode;
  label: string;
  icon: typeof Calendar;
}> = [
  { mode: 'day', label: 'Day', icon: Calendar },
  { mode: '3day', label: '3 day', icon: Columns2 },
  { mode: 'week', label: 'Week', icon: Columns3 },
  { mode: 'month', label: 'Month', icon: CalendarDays },
];

export function CalendarViewsSheet({
  open,
  onOpenChange,
  viewMode,
  onViewModeChange,
  onOpenFilters,
}: CalendarViewsSheetProps) {
  const handleSelectView = (mode: CalendarViewMode) => {
    onViewModeChange(mode);
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        hideCloseButton
        className="w-full max-w-xs p-5 flex flex-col bg-surface border-r border-border shadow-xl space-y-6"
      >
        <SheetTitle className="sr-only">Calendar Views Navigation</SheetTitle>
        <SheetDescription className="sr-only">
          Select time horizon view mode and manage calendar settings.
        </SheetDescription>

        {/* Header */}
        <div className="flex items-center justify-between pb-2">
          <h2 className="text-xl font-bold tracking-tight text-primary">Calendar Views</h2>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="p-1 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 4 Big View Mode Cards Grid */}
        <div className="grid grid-cols-3 gap-2.5">
          {VIEW_CARDS.slice(0, 3).map((item) => {
            const Icon = item.icon;
            const isActive = item.mode === viewMode;
            return (
              <button
                key={item.mode}
                type="button"
                onClick={() => handleSelectView(item.mode)}
                className={`flex flex-col items-center justify-center gap-2 p-3.5 rounded-card border transition-colors cursor-pointer aspect-square ${
                  isActive
                    ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary'
                    : 'border-border bg-surface hover:bg-surface-faded text-muted-foreground hover:text-primary'
                }`}
              >
                <Icon
                  className={`h-6 w-6 ${isActive ? 'text-primary' : 'text-muted-foreground'}`}
                />
                <span className="text-xs font-bold">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* 4th Card: Month View */}
        <div className="grid grid-cols-3 gap-2.5">
          {VIEW_CARDS.slice(3).map((item) => {
            const Icon = item.icon;
            const isActive = item.mode === viewMode;
            return (
              <button
                key={item.mode}
                type="button"
                onClick={() => handleSelectView(item.mode)}
                className={`flex flex-col items-center justify-center gap-2 p-3.5 rounded-card border transition-colors cursor-pointer aspect-square ${
                  isActive
                    ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary'
                    : 'border-border bg-surface hover:bg-surface-faded text-muted-foreground hover:text-primary'
                }`}
              >
                <Icon
                  className={`h-6 w-6 ${isActive ? 'text-primary' : 'text-muted-foreground'}`}
                />
                <span className="text-xs font-bold">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="h-px bg-border my-2" />

        {/* Navigation Action Links */}
        <div className="space-y-1 divide-y divide-border/40">
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onOpenFilters?.();
            }}
            className="w-full flex items-center justify-between py-3 text-xs font-semibold text-primary hover:text-primary/80 transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
              <span>Filters</span>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="w-full flex items-center justify-between py-3 text-xs font-semibold text-primary hover:text-primary/80 transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <CalendarClock className="h-4 w-4 text-muted-foreground" />
              <span>Waitlist</span>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="w-full flex items-center justify-between py-3 text-xs font-semibold text-primary hover:text-primary/80 transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <Settings className="h-4 w-4 text-muted-foreground" />
              <span>Personal calendar settings</span>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
