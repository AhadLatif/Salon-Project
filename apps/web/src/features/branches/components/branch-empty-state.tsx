'use client';

import { Button } from '@salon/ui';
import { Plus, Store, X } from 'lucide-react';

interface BranchEmptyStateProps {
  isFiltered: boolean;
  onAddBranch?: () => void;
  onClearFilters: () => void;
}

export function BranchEmptyState({
  isFiltered,
  onAddBranch,
  onClearFilters,
}: BranchEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-border p-12 text-center animate-step-enter bg-surface">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-faded border border-border text-primary mb-4">
        <Store className="h-7 w-7 text-muted-foreground" />
      </div>

      <h3 className="text-base font-bold text-primary">
        {isFiltered ? 'No matching locations found' : 'No salon locations added yet'}
      </h3>
      <p className="mt-1 max-w-sm text-xs text-muted-foreground">
        {isFiltered
          ? 'Try adjusting your search terms to find locations.'
          : 'Add physical salon branches to start configuring opening hours, staff allocations, and service availability.'}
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
            <span>Clear search</span>
          </Button>
        ) : onAddBranch ? (
          <Button
            size="sm"
            onClick={onAddBranch}
            className="rounded-btn text-xs gap-1.5 font-semibold bg-primary text-primary-foreground hover:bg-gray-800"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add location</span>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
