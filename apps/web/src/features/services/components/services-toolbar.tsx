'use client';

import { Button, Input } from '@salon/ui';
import { Search, SlidersHorizontal, X } from 'lucide-react';

interface ServicesToolbarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onOpenFilters: () => void;
  activeFiltersCount?: number;
}

export function ServicesToolbar({
  searchQuery,
  onSearchChange,
  onOpenFilters,
  activeFiltersCount = 0,
}: ServicesToolbarProps) {
  return (
    <div className="flex items-center gap-3">
      {/* Search Input */}
      <div className="relative flex-1 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search service name"
          className="h-10 rounded-input pl-9 pr-9 text-xs bg-surface border-border"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary p-0.5 cursor-pointer"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Filters Button (Matching Team Member Filter Button exactly) */}
      <Button
        type="button"
        variant="outline"
        onClick={onOpenFilters}
        className={`h-10 px-3.5 rounded-btn text-xs font-semibold gap-2 border-border hover:bg-surface-faded cursor-pointer shrink-0 ${
          activeFiltersCount > 0 ? 'border-primary text-primary bg-surface-faded' : 'text-gray-700'
        }`}
        aria-label="Filter services"
      >
        <SlidersHorizontal className="h-4 w-4" />
        <span className="hidden sm:inline">Filters</span>
        {activeFiltersCount > 0 && (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground text-2xs font-bold">
            {activeFiltersCount}
          </span>
        )}
      </Button>
    </div>
  );
}
