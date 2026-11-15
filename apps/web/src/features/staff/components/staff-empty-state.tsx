'use client';

import { Button } from '@salon/ui';
import { UserCheck, UserPlus, X } from 'lucide-react';

interface StaffEmptyStateProps {
  isFiltered: boolean;
  isArchivedTab?: boolean;
  onAddTeamMember?: () => void;
  onClearFilters: () => void;
}

export function StaffEmptyState({
  isFiltered,
  isArchivedTab = false,
  onAddTeamMember,
  onClearFilters,
}: StaffEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-border p-12 text-center animate-step-enter bg-surface">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-faded border border-border text-primary mb-4">
        <UserCheck className="h-7 w-7 text-muted-foreground" />
      </div>

      <h3 className="text-base font-bold text-primary">
        {isFiltered
          ? 'No matching team members found'
          : isArchivedTab
            ? 'No archived team members'
            : 'No team members added yet'}
      </h3>
      <p className="mt-1 max-w-sm text-xs text-muted-foreground">
        {isFiltered
          ? 'Try adjusting your search keywords or filter settings to find team members.'
          : isArchivedTab
            ? 'When team members leave or take extended leave, archive their profile to disable bookings while preserving their historical sales, reviews, and appointments.'
            : 'Build your salon team. Add stylists, specialists, and front-desk staff to manage their schedules and assigned services.'}
      </p>

      <div className="mt-6 flex items-center gap-3">
        {isFiltered ? (
          <Button
            variant="outline"
            size="sm"
            onClick={onClearFilters}
            className="rounded-btn text-xs gap-1.5"
          >
            <X className="h-3.5 w-3.5" />
            <span>Clear filters</span>
          </Button>
        ) : onAddTeamMember ? (
          <Button
            size="sm"
            onClick={onAddTeamMember}
            className="rounded-btn text-xs gap-1.5 font-semibold"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Add team member</span>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
