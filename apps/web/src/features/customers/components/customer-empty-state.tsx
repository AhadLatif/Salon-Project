'use client';

import { Button } from '@salon/ui';
import { UserPlus, Users } from 'lucide-react';

interface CustomerEmptyStateProps {
  isFiltered?: boolean;
  onAddClient?: () => void;
  onClearFilters?: () => void;
}

export function CustomerEmptyState({
  isFiltered,
  onAddClient,
  onClearFilters,
}: CustomerEmptyStateProps) {
  if (isFiltered) {
    return (
      <div className="flex min-h-[320px] flex-col items-center justify-center rounded-card border border-dashed border-border bg-surface p-8 text-center animate-step-enter">
        <div className="flex h-12 w-12 items-center justify-center rounded-card bg-surface-faded text-gray-400 mb-3.5 shadow-sm">
          <Users className="h-6 w-6" />
        </div>
        <h3 className="text-base font-bold text-primary">No matching clients found</h3>
        <p className="mt-1 text-xs text-muted-foreground max-w-sm">
          No clients matched your search or status filters. Try adjusting your query or resetting
          filters.
        </p>
        {onClearFilters && (
          <Button variant="outline" size="sm" onClick={onClearFilters} className="mt-4 rounded-btn">
            Clear filters
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-[380px] flex-col items-center justify-center rounded-card border border-dashed border-border bg-surface p-8 text-center animate-step-enter">
      <div className="flex h-14 w-14 items-center justify-center rounded-card bg-surface-faded text-primary mb-4 shadow-sm">
        <Users className="h-7 w-7" strokeWidth={2} />
      </div>
      <h3 className="text-lg font-bold text-primary">Your client directory is empty</h3>
      <p className="mt-1.5 text-xs text-muted-foreground max-w-md leading-relaxed">
        Start building your client relationships. When clients book appointments or when you add
        them manually, their full history, notes, and preferences will be organized here.
      </p>
      {onAddClient && (
        <Button onClick={onAddClient} className="mt-5 gap-2 rounded-btn" size="default">
          <UserPlus className="h-4 w-4" />
          Add first client
        </Button>
      )}
    </div>
  );
}
