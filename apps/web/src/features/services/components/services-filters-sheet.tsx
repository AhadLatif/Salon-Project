'use client';

import { Button, Checkbox, Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import { Check, ChevronDown, Folder, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ServiceCategory } from '../types';

export type ServiceSortOption =
  | 'name_asc'
  | 'name_desc'
  | 'price_asc'
  | 'price_desc'
  | 'duration_asc'
  | 'duration_desc';

export interface ServiceFilterState {
  sortBy: ServiceSortOption;
  categoryIds: string[];
  bookableOnly: boolean;
}

export const DEFAULT_SERVICE_FILTERS: ServiceFilterState = {
  sortBy: 'name_asc',
  categoryIds: [],
  bookableOnly: false,
};

interface ServicesFiltersSheetProps {
  isOpen: boolean;
  onClose: () => void;
  categories: ServiceCategory[];
  filters: ServiceFilterState;
  onApplyFilters: (filters: ServiceFilterState) => void;
  onResetFilters: () => void;
}

export function ServicesFiltersSheet({
  isOpen,
  onClose,
  categories,
  filters,
  onApplyFilters,
  onResetFilters,
}: ServicesFiltersSheetProps) {
  const [draft, setDraft] = useState<ServiceFilterState>(filters);
  const [openSections, setOpenSections] = useState({
    sort: true,
    categories: true,
    availability: true,
  });

  // Always synchronize draft state whenever sheet is opened
  useEffect(() => {
    if (isOpen) {
      setDraft(filters);
    }
  }, [isOpen, filters]);

  function handleOpenChange(open: boolean) {
    if (open) {
      setDraft(filters);
    } else {
      onClose();
    }
  }

  function toggleSection(section: keyof typeof openSections) {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  }

  function toggleCategory(catId: string) {
    setDraft((prev) => {
      const exists = prev.categoryIds.includes(catId);
      return {
        ...prev,
        categoryIds: exists
          ? prev.categoryIds.filter((id) => id !== catId)
          : [...prev.categoryIds, catId],
      };
    });
  }

  function handleClear() {
    setDraft(DEFAULT_SERVICE_FILTERS);
    onResetFilters();
    onClose();
  }

  function handleApply() {
    onApplyFilters(draft);
    onClose();
  }

  const sortOptions: Array<{ value: ServiceSortOption; label: string }> = [
    { value: 'name_asc', label: 'Name (A-Z)' },
    { value: 'name_desc', label: 'Name (Z-A)' },
    { value: 'price_asc', label: 'Price (Low to High)' },
    { value: 'price_desc', label: 'Price (High to Low)' },
    { value: 'duration_asc', label: 'Duration (Shortest first)' },
    { value: 'duration_desc', label: 'Duration (Longest first)' },
  ];

  return (
    <Sheet open={isOpen} onOpenChange={handleOpenChange}>
      <SheetContent
        side="right"
        hideCloseButton
        className="w-full max-w-md p-0 flex flex-col bg-surface shadow-lg border-l border-border"
      >
        <SheetTitle className="sr-only">Filter treatments</SheetTitle>
        <SheetDescription className="sr-only">
          Filter salon services by categories, duration, and booking availability.
        </SheetDescription>

        {/* 1. Desktop Floating Close Button (Outside Left of Sheet) */}
        <div className="hidden md:flex absolute -left-12 top-5 z-50">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            title="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-primary shadow-md hover:bg-surface-faded border border-border interactive-press-icon cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 2. Header with Close Button on the LEFT side matching other sheets */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border bg-surface shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="flex md:hidden h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded interactive-press-icon cursor-pointer -ml-1"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            <h2 className="text-lg font-bold text-primary">Filters</h2>
          </div>
        </div>

        {/* 4. Scrollable Filter Sections */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6 divide-y divide-border/60">
          {/* Section 1: Sort by */}
          <div className="pt-2 first:pt-0">
            <button
              type="button"
              onClick={() => toggleSection('sort')}
              className="flex items-center justify-between w-full py-2 text-sm font-bold text-primary cursor-pointer select-none interactive-press-subtle"
            >
              <span>Sort by</span>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
                  openSections.sort ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.sort && (
              <div className="mt-2 space-y-1 animate-accordion-enter">
                {sortOptions.map((opt) => {
                  const isSelected = draft.sortBy === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, sortBy: opt.value }))}
                      className={`flex items-center justify-between w-full px-3 py-2.5 rounded-input text-sm font-medium transition-colors select-none interactive-press-subtle cursor-pointer ${
                        isSelected
                          ? 'bg-surface-faded text-primary font-bold shadow-sm'
                          : 'text-gray-700 hover:bg-surface-faded/60'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {isSelected && <Check className="h-4 w-4 text-primary stroke-[2.5]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 2: Menu Categories */}
          {categories.length > 0 && (
            <div className="pt-5 border-t border-border">
              <button
                type="button"
                onClick={() => toggleSection('categories')}
                className="flex items-center justify-between w-full py-2 text-sm font-bold text-primary cursor-pointer select-none interactive-press-subtle"
              >
                <div className="flex items-center gap-2">
                  <Folder className="h-4 w-4 text-muted-foreground" />
                  <span>Categories</span>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
                    openSections.categories ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openSections.categories && (
                <div className="mt-2 space-y-1.5 animate-accordion-enter max-h-56 overflow-y-auto">
                  {categories.map((cat) => {
                    const isChecked = draft.categoryIds.includes(cat.id);
                    return (
                      <label
                        key={cat.id}
                        htmlFor={`cat-filter-${cat.id}`}
                        className="flex items-center gap-3 px-3 py-2 rounded-input hover:bg-surface-faded/60 cursor-pointer select-none interactive-press-subtle"
                      >
                        <Checkbox
                          id={`cat-filter-${cat.id}`}
                          checked={isChecked}
                          onCheckedChange={() => toggleCategory(cat.id)}
                        />
                        <span className="text-sm text-gray-800 font-medium">{cat.name}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Section 3: Availability (Online Booking) */}
          <div className="pt-5 border-t border-border">
            <button
              type="button"
              onClick={() => toggleSection('availability')}
              className="flex items-center justify-between w-full py-2 text-sm font-bold text-primary cursor-pointer select-none interactive-press-subtle"
            >
              <span>Booking Availability</span>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
                  openSections.availability ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.availability && (
              <div className="mt-2 space-y-2 animate-accordion-enter">
                <label
                  htmlFor="bookable-only-filter"
                  className="flex items-center gap-3 px-3 py-2 rounded-input hover:bg-surface-faded/60 cursor-pointer select-none interactive-press-subtle"
                >
                  <Checkbox
                    id="bookable-only-filter"
                    checked={draft.bookableOnly}
                    onCheckedChange={(checked) =>
                      setDraft((prev) => ({ ...prev, bookableOnly: checked }))
                    }
                  />
                  <span className="text-sm text-gray-800 font-medium">Bookable online only</span>
                </label>
              </div>
            )}
          </div>
        </div>

        {/* 5. Sticky Bottom Actions Bar */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-border bg-surface shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={handleClear}
            className="rounded-btn text-sm font-semibold h-11 px-5 border-border hover:bg-surface-faded interactive-press-subtle cursor-pointer"
          >
            Clear filters
          </Button>

          <Button
            type="button"
            onClick={handleApply}
            className="rounded-btn text-sm font-semibold h-11 px-8 bg-primary text-primary-foreground shadow-sm hover:bg-gray-800 interactive-press-subtle cursor-pointer"
          >
            Apply
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
