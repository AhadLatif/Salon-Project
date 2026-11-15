'use client';

import { Checkbox, Input, Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import { Search, Users, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useCapability } from '@/features/rbac';
import { appointmentAccess } from '../access';
import type { CalendarStaffMember } from '../types';

interface CalendarTeamSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staffMembers: CalendarStaffMember[];
  selectedStaffIds?: string[];
  onSelectStaffIds: (ids: string[] | undefined) => void;
  currentUserId?: string;
}

export function CalendarTeamSheet({
  open,
  onOpenChange,
  staffMembers,
  selectedStaffIds,
  onSelectStaffIds,
  currentUserId,
}: CalendarTeamSheetProps) {
  const { allowed: canViewAllStaff } = useCapability(appointmentAccess.viewAllStaffCalendars);
  const [search, setSearch] = useState('');

  const isAllSelected = !selectedStaffIds || selectedStaffIds.length === 0;

  const filteredStaff = useMemo(() => {
    if (!search.trim()) return staffMembers;
    const q = search.toLowerCase();
    return staffMembers.filter((s) => s.displayName?.toLowerCase().includes(q));
  }, [staffMembers, search]);

  if (!canViewAllStaff) return null;

  const handleToggleStaff = (staffId: string) => {
    if (isAllSelected) {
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

  const currentUserStaff = staffMembers.find((s) => s.id === currentUserId) || staffMembers[0];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        hideCloseButton
        className="w-full max-h-[85vh] rounded-t-card p-5 flex flex-col bg-surface border-t border-border shadow-xl space-y-4"
      >
        <SheetTitle className="sr-only">Select Team Members</SheetTitle>
        <SheetDescription className="sr-only">
          Filter calendar schedule by team members.
        </SheetDescription>

        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <h3 className="text-base font-bold text-primary">Team Members</h3>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="p-1 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search team members"
            className="h-9 pl-9 pr-3 text-xs rounded-input bg-surface border-border"
          />
        </div>

        {/* Quick Presets */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onSelectStaffIds(undefined);
              onOpenChange(false);
            }}
            className={`flex items-center gap-2 p-2.5 rounded-input text-xs font-semibold cursor-pointer border ${
              isAllSelected
                ? 'border-primary bg-primary/5 text-primary'
                : 'border-border bg-surface text-muted-foreground hover:text-primary hover:bg-surface-faded'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>All team</span>
          </button>

          {currentUserStaff && (
            <button
              type="button"
              onClick={() => {
                onSelectStaffIds([currentUserStaff.id]);
                onOpenChange(false);
              }}
              className={`flex items-center gap-2 p-2.5 rounded-input text-xs font-semibold cursor-pointer border ${
                !isAllSelected &&
                selectedStaffIds.length === 1 &&
                selectedStaffIds[0] === currentUserStaff.id
                  ? 'border-primary bg-primary/5 text-primary'
                  : 'border-border bg-surface text-muted-foreground hover:text-primary hover:bg-surface-faded'
              }`}
            >
              <div className="flex h-4 w-4 items-center justify-center rounded-full bg-surface-faded text-3xs font-bold text-primary">
                {currentUserStaff.displayName.charAt(0).toUpperCase()}
              </div>
              <span className="truncate">{currentUserStaff.displayName} (You)</span>
            </button>
          )}
        </div>

        {/* Staff Checkbox List */}
        <div className="flex-1 overflow-y-auto space-y-1 divide-y divide-border/30 max-h-60 pr-1">
          {filteredStaff.map((staff) => {
            const isChecked = isAllSelected || selectedStaffIds.includes(staff.id);
            const initial = staff.displayName.charAt(0).toUpperCase();

            return (
              <button
                key={staff.id}
                type="button"
                onClick={() => handleToggleStaff(staff.id)}
                className="w-full flex items-center justify-between py-2.5 px-2 rounded-input text-xs text-left hover:bg-surface-faded transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Checkbox
                    checked={isChecked}
                    onCheckedChange={() => handleToggleStaff(staff.id)}
                    aria-label={`Toggle ${staff.displayName}`}
                  />

                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-faded border border-border text-xs font-bold text-primary shrink-0">
                    {initial}
                  </div>

                  <div className="min-w-0">
                    <p className="truncate font-semibold text-primary">{staff.displayName}</p>
                    {staff.jobTitle && (
                      <p className="truncate text-3xs text-muted-foreground">{staff.jobTitle}</p>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Done Button */}
        <div className="pt-2 border-t border-border">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="w-full py-2.5 rounded-btn bg-primary text-primary-foreground text-xs font-bold shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
          >
            Done
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
