'use client';

import { Button, Checkbox, Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import { Check, ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export type StaffSortOption = 'custom' | 'name_asc' | 'name_desc' | 'oldest' | 'newest';

export interface StaffFilterState {
  sortBy: StaffSortOption;
  branchIds: string[];
  types: ('bookable' | 'non_bookable')[];
  statuses: ('active' | 'inactive' | 'terminated')[];
}

export const DEFAULT_STAFF_FILTERS: StaffFilterState = {
  sortBy: 'name_asc',
  branchIds: [],
  types: [],
  statuses: [],
};

interface StaffFiltersSheetProps {
  isOpen: boolean;
  onClose: () => void;
  filters: StaffFilterState;
  onApplyFilters: (filters: StaffFilterState) => void;
  onResetFilters: () => void;
}

export function StaffFiltersSheet({
  isOpen,
  onClose,
  filters,
  onApplyFilters,
  onResetFilters,
}: StaffFiltersSheetProps) {
  const [draft, setDraft] = useState<StaffFilterState>(filters);
  const [openSections, setOpenSections] = useState({
    sort: true,
    locations: true,
    type: true,
    status: true,
  });

  // Always synchronize draft state whenever sheet is opened
  useEffect(() => {
    if (isOpen) {
      setDraft(filters);
    }
  }, [isOpen, filters]);

  // Reset draft to current filters when opened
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

  function _toggleBranch(branchId: string) {
    setDraft((prev) => {
      const exists = prev.branchIds.includes(branchId);
      return {
        ...prev,
        branchIds: exists
          ? prev.branchIds.filter((id) => id !== branchId)
          : [...prev.branchIds, branchId],
      };
    });
  }

  function toggleType(type: 'bookable' | 'non_bookable') {
    setDraft((prev) => {
      const exists = prev.types.includes(type);
      return {
        ...prev,
        types: exists ? prev.types.filter((t) => t !== type) : [...prev.types, type],
      };
    });
  }

  function toggleStatus(status: 'active' | 'inactive' | 'terminated') {
    setDraft((prev) => {
      const exists = prev.statuses.includes(status);
      return {
        ...prev,
        statuses: exists ? prev.statuses.filter((s) => s !== status) : [...prev.statuses, status],
      };
    });
  }

  function handleClear() {
    setDraft(DEFAULT_STAFF_FILTERS);
    onResetFilters();
    onClose();
  }

  function handleApply() {
    onApplyFilters(draft);
    onClose();
  }

  const sortOptions: Array<{ value: StaffSortOption; label: string }> = [
    { value: 'name_asc', label: 'Name (A-Z)' },
    { value: 'name_desc', label: 'Name (Z-A)' },
    { value: 'oldest', label: 'Started at (oldest first)' },
    { value: 'newest', label: 'Started at (newest first)' },
  ];

  return (
    <Sheet open={isOpen} onOpenChange={handleOpenChange}>
      <SheetContent
        side="right"
        hideCloseButton
        className="w-full max-w-md p-0 flex flex-col bg-surface shadow-lg border-l border-border"
      >
        <SheetTitle className="sr-only">Filter team members</SheetTitle>
        <SheetDescription className="sr-only">
          Filter salon staff by location, booking availability, and status.
        </SheetDescription>

        {/* Desktop Backdrop Floating Close Button (Outside Left of Sheet) */}
        <div className="hidden md:flex absolute -left-12 top-5 z-50">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            title="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-primary shadow-md hover:bg-surface-faded border border-border interactive-press-icon"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Header with Close Button on the LEFT side matching other sheets */}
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

        {/* Scrollable Filter Sections */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6 divide-y divide-border/60">
          {/* 1. Sort By */}
          {/* 1. Sort by */}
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
                      className={`flex items-center justify-between w-full px-3 py-2.5 rounded-input text-sm font-medium transition-colors select-none interactive-press-subtle ${
                        isSelected
                          ? 'bg-surface-faded text-primary font-bold cursor-pointer'
                          : 'text-gray-700 hover:bg-surface-faded/60 cursor-pointer'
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

          {/* 3. Type (Bookable / Non-Bookable) */}
          <div className="pt-5 border-t border-border">
            <button
              type="button"
              onClick={() => toggleSection('type')}
              className="flex items-center justify-between w-full py-2 text-sm font-bold text-primary cursor-pointer select-none interactive-press-subtle"
            >
              <span>Type</span>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
                  openSections.type ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.type && (
              <div className="mt-2 space-y-2 animate-accordion-enter">
                <label
                  htmlFor="staff-filter-bookable"
                  className="flex items-center gap-3 px-3 py-2 rounded-input hover:bg-surface-faded/60 cursor-pointer select-none interactive-press-subtle"
                >
                  <Checkbox
                    id="staff-filter-bookable"
                    checked={draft.types.includes('bookable')}
                    onCheckedChange={() => toggleType('bookable')}
                  />
                  <span className="text-sm text-gray-800 font-medium">Bookable</span>
                </label>
                <label
                  htmlFor="staff-filter-non-bookable"
                  className="flex items-center gap-3 px-3 py-2 rounded-input hover:bg-surface-faded/60 cursor-pointer select-none interactive-press-subtle"
                >
                  <Checkbox
                    id="staff-filter-non-bookable"
                    checked={draft.types.includes('non_bookable')}
                    onCheckedChange={() => toggleType('non_bookable')}
                  />
                  <span className="text-sm text-gray-800 font-medium">Non-bookable</span>
                </label>
              </div>
            )}
          </div>

          {/* 4. Status (Active / Inactive) */}
          <div className="pt-5 border-t border-border">
            <button
              type="button"
              onClick={() => toggleSection('status')}
              className="flex items-center justify-between w-full py-2 text-sm font-bold text-primary cursor-pointer select-none interactive-press-subtle"
            >
              <span>Status</span>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
                  openSections.status ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.status && (
              <div className="mt-2 space-y-2 animate-accordion-enter">
                <label
                  htmlFor="staff-filter-active"
                  className="flex items-center gap-3 px-3 py-2 rounded-input hover:bg-surface-faded/60 cursor-pointer select-none interactive-press-subtle"
                >
                  <Checkbox
                    id="staff-filter-active"
                    checked={draft.statuses.includes('active')}
                    onCheckedChange={() => toggleStatus('active')}
                  />
                  <span className="text-sm text-gray-800 font-medium">Active</span>
                </label>
                <label
                  htmlFor="staff-filter-inactive"
                  className="flex items-center gap-3 px-3 py-2 rounded-input hover:bg-surface-faded/60 cursor-pointer select-none interactive-press-subtle"
                >
                  <Checkbox
                    id="staff-filter-inactive"
                    checked={draft.statuses.includes('inactive')}
                    onCheckedChange={() => toggleStatus('inactive')}
                  />
                  <span className="text-sm text-gray-800 font-medium">Archived</span>
                </label>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Bottom Actions Bar matching Fresha reference */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-border bg-surface shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={handleClear}
            className="rounded-btn text-sm font-semibold h-11 px-5 border-border hover:bg-surface-faded interactive-press-subtle"
          >
            Clear filters
          </Button>

          <Button
            type="button"
            onClick={handleApply}
            className="rounded-btn text-sm font-semibold h-11 px-8 bg-primary text-primary-foreground shadow-sm hover:bg-gray-800 interactive-press-subtle"
          >
            Apply
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
