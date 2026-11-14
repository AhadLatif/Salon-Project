'use client';

import { Users } from 'lucide-react';
import type { CalendarStaffMember } from '../types';

interface CalendarStaffRightRailProps {
  staffMembers: CalendarStaffMember[];
  selectedStaffIds?: string[];
  onSelectStaffIds?: (ids: string[] | undefined) => void;
}

export function CalendarStaffRightRail({
  staffMembers,
  selectedStaffIds,
  onSelectStaffIds,
}: CalendarStaffRightRailProps) {
  if (staffMembers.length === 0) return null;

  const isAllActive = !selectedStaffIds || selectedStaffIds.length === 0;

  const handleToggleStaff = (id: string) => {
    if (!onSelectStaffIds) return;
    if (isAllActive) {
      onSelectStaffIds([id]);
      return;
    }
    if (selectedStaffIds.includes(id)) {
      const next = selectedStaffIds.filter((sId) => sId !== id);
      onSelectStaffIds(next.length === 0 ? undefined : next);
    } else {
      onSelectStaffIds([...selectedStaffIds, id]);
    }
  };

  const getInitials = (name: string) => {
    return name
      .trim()
      .split(' ')
      .map((w) => w.charAt(0))
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  return (
    <aside
      className="w-13 sm:w-14 shrink-0 border-l border-border bg-surface py-3 flex flex-col items-center gap-2.5 select-none z-20"
      aria-label="Team member filters"
    >
      {/* 1. All Team Members Button */}
      <button
        type="button"
        onClick={() => onSelectStaffIds?.(undefined)}
        title="All team members"
        aria-label="All team members"
        className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer ${
          isAllActive
            ? 'bg-primary text-primary-foreground font-bold shadow-sm'
            : 'bg-surface-faded border border-border text-muted-foreground hover:text-primary hover:bg-surface-faded/80'
        }`}
      >
        <Users className="h-4 w-4" />
      </button>

      <div className="w-6 border-t border-border my-0.5" />

      {/* 2. Individual Staff Member Avatars */}
      <div className="flex flex-col items-center gap-2 overflow-y-auto scrollbar-none max-h-full">
        {staffMembers.map((staff) => {
          const isSelected = Boolean(selectedStaffIds?.includes(staff.id));
          const initials = getInitials(staff.displayName);

          return (
            <button
              key={staff.id}
              type="button"
              onClick={() => handleToggleStaff(staff.id)}
              title={staff.displayName}
              aria-label={`Filter by ${staff.displayName}`}
              className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-primary text-primary-foreground shadow-sm ring-2 ring-primary ring-offset-2 ring-offset-surface'
                  : 'bg-surface-faded border border-border text-primary hover:border-gray-400'
              }`}
            >
              {initials}
            </button>
          );
        })}
      </div>
    </aside>
  );
}
