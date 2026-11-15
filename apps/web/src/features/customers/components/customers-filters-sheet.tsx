'use client';

import { Button, Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import { Check, ChevronDown, SlidersHorizontal, UserCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useCustomerTags } from '../hooks';

export type CustomerSortOption = 'name_asc' | 'name_desc' | 'newest' | 'oldest';

export interface CustomerFilterState {
  sortBy: CustomerSortOption;
  status: 'all' | 'active' | 'archived';
  marketingOptIn: 'all' | 'opted_in' | 'opted_out';
  tagId?: string;
}

export const DEFAULT_CUSTOMER_FILTERS: CustomerFilterState = {
  sortBy: 'name_asc',
  status: 'all',
  marketingOptIn: 'all',
  tagId: undefined,
};

interface CustomersFiltersSheetProps {
  isOpen: boolean;
  onClose: () => void;
  filters: CustomerFilterState;
  onApplyFilters: (filters: CustomerFilterState) => void;
  onResetFilters: () => void;
}

export function CustomersFiltersSheet({
  isOpen,
  onClose,
  filters,
  onApplyFilters,
  onResetFilters,
}: CustomersFiltersSheetProps) {
  const [draft, setDraft] = useState<CustomerFilterState>(filters);
  const { data: tags, isError: isTagsError } = useCustomerTags();
  const [openSections, setOpenSections] = useState({
    sort: true,
    status: true,
    marketing: true,
    tag: true,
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

  function handleClear() {
    setDraft(DEFAULT_CUSTOMER_FILTERS);
    onResetFilters();
    onClose();
  }

  function handleApply() {
    onApplyFilters(draft);
    onClose();
  }

  const sortOptions: Array<{ value: CustomerSortOption; label: string }> = [
    { value: 'name_asc', label: 'Name (A-Z)' },
    { value: 'name_desc', label: 'Name (Z-A)' },
    { value: 'newest', label: 'Client since (Newest first)' },
    { value: 'oldest', label: 'Client since (Oldest first)' },
  ];

  const statusOptions: Array<{ value: 'all' | 'active' | 'archived'; label: string }> = [
    { value: 'all', label: 'All clients' },
    { value: 'active', label: 'Active clients' },
    { value: 'archived', label: 'Archived clients' },
  ];

  const marketingOptions: Array<{ value: 'all' | 'opted_in' | 'opted_out'; label: string }> = [
    { value: 'all', label: 'All communications' },
    { value: 'opted_in', label: 'Marketing opted-in only' },
    { value: 'opted_out', label: 'Marketing opted-out' },
  ];

  return (
    <Sheet open={isOpen} onOpenChange={handleOpenChange}>
      <SheetContent
        side="right"
        hideCloseButton
        className="w-full max-w-md p-0 flex flex-col bg-surface shadow-lg border-l border-border"
      >
        <SheetTitle className="sr-only">Filter clients</SheetTitle>
        <SheetDescription className="sr-only">
          Filter salon clients by account status, communication preferences, and join date.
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

          {/* Section 2: Account Status */}
          <div className="pt-5 border-t border-border">
            <button
              type="button"
              onClick={() => toggleSection('status')}
              className="flex items-center justify-between w-full py-2 text-sm font-bold text-primary cursor-pointer select-none interactive-press-subtle"
            >
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-muted-foreground" />
                <span>Client Status</span>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
                  openSections.status ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.status && (
              <div className="mt-2 space-y-1 animate-accordion-enter">
                {statusOptions.map((opt) => {
                  const isSelected = draft.status === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, status: opt.value }))}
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

          {/* Section 3: Marketing Consent */}
          <div className="pt-5 border-t border-border">
            <button
              type="button"
              onClick={() => toggleSection('marketing')}
              className="flex items-center justify-between w-full py-2 text-sm font-bold text-primary cursor-pointer select-none interactive-press-subtle"
            >
              <span>Marketing Consent</span>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
                  openSections.marketing ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.marketing && (
              <div className="mt-2 space-y-1 animate-accordion-enter">
                {marketingOptions.map((opt) => {
                  const isSelected = draft.marketingOptIn === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, marketingOptIn: opt.value }))}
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

          {/* Section 4: Client Tag */}
          {tags && tags.length > 0 && !isTagsError && (
            <div className="pt-5 border-t border-border">
              <button
                type="button"
                onClick={() => toggleSection('tag')}
                className="flex items-center justify-between w-full py-2 text-sm font-bold text-primary cursor-pointer select-none interactive-press-subtle"
              >
                <span>Client Tag</span>
                <ChevronDown
                  className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
                    openSections.tag ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openSections.tag && (
                <div className="mt-2 space-y-1 animate-accordion-enter">
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, tagId: undefined }))}
                    className={`flex items-center justify-between w-full px-3 py-2.5 rounded-input text-sm font-medium transition-colors select-none interactive-press-subtle cursor-pointer ${
                      !draft.tagId
                        ? 'bg-surface-faded text-primary font-bold shadow-sm'
                        : 'text-gray-700 hover:bg-surface-faded/60'
                    }`}
                  >
                    <span>All tags</span>
                    {!draft.tagId && <Check className="h-4 w-4 text-primary stroke-[2.5]" />}
                  </button>
                  {tags.map((t) => {
                    const isSelected = draft.tagId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, tagId: t.id }))}
                        className={`flex items-center justify-between w-full px-3 py-2.5 rounded-input text-sm font-medium transition-colors select-none interactive-press-subtle cursor-pointer ${
                          isSelected
                            ? 'bg-surface-faded text-primary font-bold shadow-sm'
                            : 'text-gray-700 hover:bg-surface-faded/60'
                        }`}
                      >
                        <span>{t.name}</span>
                        {isSelected && <Check className="h-4 w-4 text-primary stroke-[2.5]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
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
