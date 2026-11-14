'use client';

import {
  Checkbox,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
} from '@salon/ui';
import { CalendarClock, ChevronDown, Search, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useCapability } from '@/features/rbac';
import { appointmentAccess } from '../access';
import type { CalendarStaffMember } from '../types';

interface CalendarTeamSelectorProps {
  staffMembers: CalendarStaffMember[];
  selectedStaffIds?: string[];
  onSelectStaffIds: (ids: string[] | undefined) => void;
  currentUserId?: string;
}

export function CalendarTeamSelector({
  staffMembers,
  selectedStaffIds,
  onSelectStaffIds,
  currentUserId,
}: CalendarTeamSelectorProps) {
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const isAllSelected = !selectedStaffIds || selectedStaffIds.length === 0;

  const filteredStaff = useMemo(() => {
    if (!search.trim()) return staffMembers;
    const q = search.toLowerCase();
    return staffMembers.filter((s) => s.displayName.toLowerCase().includes(q));
  }, [staffMembers, search]);

  const triggerLabel = useMemo(() => {
    if (isAllSelected || selectedStaffIds.length === staffMembers.length) {
      return 'All team';
    }
    if (selectedStaffIds.length === 1) {
      const found = staffMembers.find((s) => s.id === selectedStaffIds[0]);
      return found?.displayName || '1 team member';
    }
    return `${selectedStaffIds.length} team members`;
  }, [isAllSelected, selectedStaffIds, staffMembers]);

  const handleToggleStaff = (staffId: string) => {
    if (isAllSelected) {
      // Switch from all to single staff member
      onSelectStaffIds([staffId]);
      return;
    }

    if (selectedStaffIds.includes(staffId)) {
      const next = selectedStaffIds.filter((id) => id !== staffId);
      onSelectStaffIds(next.length === 0 ? undefined : next);
    } else {
      const next = [...selectedStaffIds, staffId];
      onSelectStaffIds(next.length === staffMembers.length ? undefined : next);
    }
  };

  const { allowed: canViewAllStaff } = useCapability(appointmentAccess.viewAllStaffCalendars);
  const currentUserStaff = staffMembers.find((s) => s.id === currentUserId) || staffMembers[0];

  if (!canViewAllStaff) {
    return (
      <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-btn border border-border bg-surface-faded text-primary shadow-sm shrink-0">
        <Users className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="truncate max-w-[130px]">
          {currentUserStaff?.displayName || 'My schedule'}
        </span>
      </div>
    );
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-btn border border-border bg-surface hover:bg-surface-faded text-primary transition-colors cursor-pointer shadow-sm shrink-0"
        >
          <span>{triggerLabel}</span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="start"
        className="w-72 p-2 rounded-card bg-surface border border-border shadow-lg space-y-1.5"
      >
        {/* Search Input */}
        <div className="relative px-1 pt-1 pb-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            className="h-8 pl-8 pr-2.5 text-xs rounded-input bg-surface border-border"
          />
        </div>

        {/* Quick Presets */}
        <div className="space-y-0.5">
          <DropdownMenuItem
            onClick={() => {
              onSelectStaffIds(undefined);
              setIsOpen(false);
            }}
            className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-input text-xs font-semibold cursor-pointer text-primary hover:bg-surface-faded"
          >
            <CalendarClock className="h-4 w-4 text-muted-foreground" />
            <span>Scheduled team</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={() => {
              onSelectStaffIds(undefined);
              setIsOpen(false);
            }}
            className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-input text-xs font-semibold cursor-pointer ${
              isAllSelected
                ? 'bg-primary text-primary-foreground'
                : 'text-primary hover:bg-surface-faded'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>All team</span>
          </DropdownMenuItem>

          {currentUserStaff && (
            <DropdownMenuItem
              onClick={() => {
                onSelectStaffIds([currentUserStaff.id]);
                setIsOpen(false);
              }}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-input text-xs font-semibold cursor-pointer ${
                !isAllSelected &&
                selectedStaffIds.length === 1 &&
                selectedStaffIds[0] === currentUserStaff.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-primary hover:bg-surface-faded'
              }`}
            >
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-faded border border-border text-3xs font-bold text-primary shrink-0">
                {currentUserStaff.displayName.charAt(0).toUpperCase()}
              </div>
              <span className="truncate">{currentUserStaff.displayName} (You)</span>
            </DropdownMenuItem>
          )}
        </div>

        <DropdownMenuSeparator className="my-1 bg-border" />

        {/* All Team Members Checkbox Header */}
        <button
          type="button"
          onClick={() => onSelectStaffIds(undefined)}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-input text-xs font-bold text-primary hover:bg-surface-faded text-left cursor-pointer transition-colors"
        >
          <Checkbox
            checked={isAllSelected}
            onCheckedChange={() => onSelectStaffIds(undefined)}
            aria-label="Select all team members"
          />
          <span>All team members</span>
        </button>

        {/* Staff Checkbox Items List */}
        <div className="max-h-52 overflow-y-auto space-y-0.5 divide-y divide-border/30 scrollbar-none">
          {filteredStaff.map((staff) => {
            const isChecked = isAllSelected || selectedStaffIds.includes(staff.id);
            const initial = staff.displayName.charAt(0).toUpperCase();

            return (
              <button
                key={staff.id}
                type="button"
                onClick={() => handleToggleStaff(staff.id)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-input text-xs text-left hover:bg-surface-faded transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Checkbox
                    checked={isChecked}
                    onCheckedChange={() => handleToggleStaff(staff.id)}
                    aria-label={`Toggle ${staff.displayName}`}
                  />

                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-faded border border-border text-3xs font-bold text-primary shrink-0">
                    {initial}
                  </div>

                  <span className="truncate font-semibold text-primary">{staff.displayName}</span>
                </div>
              </button>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
