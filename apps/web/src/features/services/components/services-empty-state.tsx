'use client';

import { Button } from '@salon/ui';
import { Plus, Scissors } from 'lucide-react';
import Link from 'next/link';

interface ServicesEmptyStateProps {
  allServicesCount: number;
  searchQuery: string;
  onResetFilters: () => void;
}

export function ServicesEmptyState({
  allServicesCount,
  searchQuery,
  onResetFilters,
}: ServicesEmptyStateProps) {
  return (
    <div className="rounded-card border border-dashed border-border bg-surface p-12 text-center space-y-3">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-faded text-primary">
        <Scissors className="h-6 w-6" />
      </div>
      <h2 className="text-sm font-bold text-primary">
        {allServicesCount === 0
          ? 'Start building your treatment menu'
          : 'No services match your filters'}
      </h2>
      <p className="text-xs text-muted-foreground max-w-sm mx-auto">
        {allServicesCount === 0
          ? 'Add treatments so clients can book appointments online.'
          : searchQuery
            ? `No treatments found matching "${searchQuery}". Try a different keyword.`
            : 'No treatments found matching selected filters.'}
      </p>
      {allServicesCount === 0 ? (
        <div className="pt-2">
          <Button
            asChild
            type="button"
            size="sm"
            className="rounded-btn bg-primary text-primary-foreground text-xs font-semibold px-4"
          >
            <Link href="/partner/services/new">
              <Plus className="h-4 w-4 mr-1.5" />
              <span>Create service</span>
            </Link>
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onResetFilters}
          className="rounded-btn text-xs font-semibold px-4 cursor-pointer"
        >
          Reset filters
        </Button>
      )}
    </div>
  );
}
