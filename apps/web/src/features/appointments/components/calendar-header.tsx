'use client';

import { Button, DatePicker } from '@salon/ui';
import { addDays, addMonths, endOfWeek, format, startOfWeek } from 'date-fns';
import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Menu,
  MessageSquare,
  Plus,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useCapability } from '@/features/rbac';
import { appointmentAccess } from '../access';
import type { CalendarFilters, CalendarStaffMember, CalendarViewMode } from '../types';
import { toLocalCivilDateStr } from '../utils/branch-timezone';
import { CalendarTeamSelector } from './calendar-team-selector';
import { CalendarViewSelector } from './calendar-view-selector';

interface CalendarHeaderProps {
  filters: CalendarFilters;
  viewMode: CalendarViewMode;
  onFilterChange: (updates: Partial<CalendarFilters>) => void;
  onViewModeChange: (mode: CalendarViewMode) => void;
  onNewAppointment: () => void;
  staffMembers?: CalendarStaffMember[];
  selectedStaffIds?: string[];
  onSelectStaffIds?: (ids: string[] | undefined) => void;
  onOpenViewsSheet?: () => void;
  userFullName?: string;
  truncatedInfo?: { shown: number; total: number } | null;
}

export function CalendarHeader({
  filters,
  viewMode,
  onFilterChange,
  onViewModeChange,
  onNewAppointment,
  staffMembers = [],
  selectedStaffIds,
  onSelectStaffIds = () => {},
  onOpenViewsSheet = () => {},
  userFullName = 'App Tester',
  truncatedInfo,
}: CalendarHeaderProps) {
  const { allowed: canCreateBooking } = useCapability(appointmentAccess.createBooking);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const currentDate = filters.selectedDate;

  // Compute Prev/Next step depending on view mode
  const handlePrev = () => {
    let next = new Date(currentDate);
    if (viewMode === 'day') next = addDays(currentDate, -1);
    else if (viewMode === '3day') next = addDays(currentDate, -3);
    else if (viewMode === 'week') next = addDays(currentDate, -7);
    else if (viewMode === 'month') next = addMonths(currentDate, -1);
    onFilterChange({ selectedDate: next });
  };

  const handleNext = () => {
    let next = new Date(currentDate);
    if (viewMode === 'day') next = addDays(currentDate, 1);
    else if (viewMode === '3day') next = addDays(currentDate, 3);
    else if (viewMode === 'week') next = addDays(currentDate, 7);
    else if (viewMode === 'month') next = addMonths(currentDate, 1);
    onFilterChange({ selectedDate: next });
  };

  const handleToday = () => {
    onFilterChange({ selectedDate: new Date() });
  };

  // Format date range text for desktop & mobile
  const dateRangeDisplay = useMemo(() => {
    if (viewMode === 'day') {
      return format(currentDate, 'EEEE, d MMMM yyyy');
    }
    if (viewMode === '3day') {
      const end = addDays(currentDate, 2);
      return `${format(currentDate, 'd MMM')} – ${format(end, 'd MMM yyyy')}`;
    }
    if (viewMode === 'week') {
      const monday = startOfWeek(currentDate, { weekStartsOn: 1 });
      const sunday = endOfWeek(currentDate, { weekStartsOn: 1 });
      return `${format(monday, 'd MMM')} – ${format(sunday, 'd MMM yyyy')}`;
    }
    return format(currentDate, 'MMMM yyyy');
  }, [currentDate, viewMode]);

  // Mobile top header title matching Fresha Image 1 (e.g. "Oct 18 – 20")
  const mobileDateTitle = useMemo(() => {
    if (viewMode === 'day') {
      return format(currentDate, 'MMM d, yyyy');
    }
    if (viewMode === '3day') {
      const end = addDays(currentDate, 2);
      return `${format(currentDate, 'MMM d')} – ${format(end, 'd')}`;
    }
    if (viewMode === 'week') {
      const monday = startOfWeek(currentDate, { weekStartsOn: 1 });
      const sunday = endOfWeek(currentDate, { weekStartsOn: 1 });
      return `${format(monday, 'MMM d')} – ${format(sunday, 'd')}`;
    }
    return format(currentDate, 'MMMM yyyy');
  }, [currentDate, viewMode]);

  const dateInputValue = toLocalCivilDateStr(currentDate);
  const isToday = toLocalCivilDateStr(currentDate) === toLocalCivilDateStr(new Date());

  const userInitials = useMemo(() => {
    const parts = userFullName.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
    }
    return userFullName.slice(0, 2).toUpperCase();
  }, [userFullName]);

  return (
    <div className="flex flex-col border-b border-border bg-surface shrink-0 select-none">
      {/* ======================================================== */}
      {/* 1. Mobile Header (< md:) Matching Fresha Image 1        */}
      {/* ======================================================== */}
      <div className="flex md:hidden items-center justify-between px-3.5 py-2.5">
        {/* Left: Hamburger Icon & Date Range Dropdown Trigger */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenViewsSheet}
            className="p-1.5 -ml-1.5 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
            aria-label="Open calendar views"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setIsDatePickerOpen((prev) => !prev)}
            className="flex items-center gap-1.5 text-base font-bold text-primary hover:text-primary/80 transition-colors cursor-pointer"
          >
            <span>{mobileDateTitle}</span>
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>

        {/* Right: Add Button, Chat, Bell Notification & User Initials Avatar */}
        <div className="flex items-center gap-2">
          {canCreateBooking && (
            <Button
              type="button"
              onClick={onNewAppointment}
              size="sm"
              className="h-8 px-3 rounded-btn bg-primary text-primary-foreground text-xs font-semibold gap-1 shadow-sm hover:bg-gray-800 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </Button>
          )}

          <button
            type="button"
            className="p-1.5 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
            aria-label="Messages"
          >
            <MessageSquare className="h-4 w-4" />
          </button>

          <button
            type="button"
            className="relative p-1.5 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-danger ring-2 ring-surface" />
          </button>

          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-faded border border-border text-2xs font-bold text-primary">
            {userInitials}
          </div>
        </div>
      </div>

      {/* Mobile Collapsible Date Picker */}
      {isDatePickerOpen && (
        <div className="md:hidden px-4 pb-3 pt-1 border-t border-border bg-surface-faded/40 animate-step-enter">
          <DatePicker
            value={dateInputValue}
            onChange={(val) => {
              if (val) {
                const [year, month, day] = val.split('-').map(Number);
                onFilterChange({ selectedDate: new Date(year, month - 1, day) });
                setIsDatePickerOpen(false);
              }
            }}
            showClear={false}
            className="h-8 text-xs bg-surface border-border"
            ariaLabel="Select calendar date"
          />
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. Desktop Header (≥ md:) Matching Fresha Desktop       */}
      {/* ======================================================== */}
      <div className="hidden md:flex items-center justify-between px-6 py-3">
        {/* Left: Navigation Controls & Date Range Display */}
        <div className="flex items-center gap-3">
          {/* Jump Controls */}
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleToday}
              className={`rounded-btn text-xs font-semibold px-3 transition-colors ${
                isToday ? 'bg-surface-faded text-primary' : 'text-gray-700 hover:text-primary'
              }`}
            >
              Today
            </Button>

            <div className="flex items-center rounded-btn border border-border bg-surface shadow-sm">
              <button
                type="button"
                onClick={handlePrev}
                className="flex h-8 w-8 items-center justify-center text-gray-600 hover:text-primary hover:bg-surface-faded transition-colors rounded-l-full cursor-pointer"
                aria-label="Previous date period"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="h-4 w-px bg-border" />
              <button
                type="button"
                onClick={handleNext}
                className="flex h-8 w-8 items-center justify-center text-gray-600 hover:text-primary hover:bg-surface-faded transition-colors rounded-r-full cursor-pointer"
                aria-label="Next date period"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Formatted Date Range Title */}
          <h2 className="text-sm font-bold text-primary min-w-[180px] pl-1">{dateRangeDisplay}</h2>

          {/* Date Picker Popover */}
          <div className="w-44">
            <DatePicker
              value={dateInputValue}
              onChange={(val) => {
                if (val) {
                  const [year, month, day] = val.split('-').map(Number);
                  onFilterChange({ selectedDate: new Date(year, month - 1, day) });
                }
              }}
              formatDisplay={(d) => format(d, 'MMM d, yyyy')}
              showClear={false}
              className="h-8 font-semibold text-xs border-border bg-surface text-primary"
              ariaLabel="Change calendar date"
            />
          </div>
        </div>

        {/* Right: Team Selector, View Mode Dropdown & Add Button */}
        <div className="flex items-center gap-2.5">
          {/* Team Filter Dropdown */}
          <CalendarTeamSelector
            staffMembers={staffMembers}
            selectedStaffIds={selectedStaffIds}
            onSelectStaffIds={onSelectStaffIds}
          />

          {/* View Horizon Dropdown (Day, 3 day, Week, Month) */}
          <CalendarViewSelector viewMode={viewMode} onViewModeChange={onViewModeChange} />

          {/* Primary Action Button */}
          {canCreateBooking && (
            <Button
              type="button"
              onClick={onNewAppointment}
              className="rounded-btn bg-primary text-primary-foreground shadow-sm hover:opacity-95 transition-opacity flex items-center gap-1.5 px-4 h-8 text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add</span>
            </Button>
          )}
        </div>
      </div>

      {/* 3. Truncated Range Warning Banner (FE-15) */}
      {truncatedInfo && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 border-t border-border bg-surface-faded px-4 py-2 text-xs text-primary shrink-0"
        >
          <span className="truncate font-medium">
            Showing first {truncatedInfo.shown} of {truncatedInfo.total} appointments in this range
            — switch to Day view or filter by team member to see all bookings.
          </span>
          {viewMode !== 'day' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onViewModeChange('day')}
              className="h-7 rounded-btn px-2.5 text-2xs font-semibold shrink-0"
            >
              Switch to Day view
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
