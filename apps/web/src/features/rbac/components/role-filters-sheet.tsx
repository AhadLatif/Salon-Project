'use client';

import { Button, Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import { Filter, X } from 'lucide-react';

export type RoleTypeFilter = 'all' | 'system' | 'custom';

interface RoleFiltersSheetProps {
  isOpen: boolean;
  onClose: () => void;
  typeFilter: RoleTypeFilter;
  onTypeFilterChange: (val: RoleTypeFilter) => void;
  onReset: () => void;
}

export function RoleFiltersSheet({
  isOpen,
  onClose,
  typeFilter,
  onTypeFilterChange,
  onReset,
}: RoleFiltersSheetProps) {
  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md p-0 gap-0 border-l border-border bg-surface flex flex-col h-full focus:outline-none"
      >
        {/* Header */}
        <div className="p-6 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Filter className="h-5 w-5 text-primary" />
            <SheetTitle className="text-lg font-bold text-primary">Filter Roles</SheetTitle>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-8 w-8 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded cursor-pointer"
            aria-label="Close filters"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <SheetDescription className="sr-only">
          Filter workspace roles by classification or properties
        </SheetDescription>

        {/* Filter Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {/* Classification Filter */}
          <div className="space-y-3">
            <span className="block text-xs font-bold text-primary uppercase tracking-wider">
              Role Classification
            </span>
            <div className="space-y-2">
              {[
                { id: 'all', label: 'All Roles', desc: 'Display both system and custom roles' },
                {
                  id: 'custom',
                  label: 'Custom Roles',
                  desc: 'Roles created specifically for this salon',
                },
                {
                  id: 'system',
                  label: 'System Roles',
                  desc: 'Pre-configured platform roles (Owner, etc.)',
                },
              ].map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-start gap-3 p-3.5 rounded-input border transition-colors cursor-pointer ${
                    typeFilter === opt.id
                      ? 'border-primary bg-surface-faded/60'
                      : 'border-border bg-surface hover:bg-surface-faded/30'
                  }`}
                >
                  <input
                    type="radio"
                    name="roleType"
                    checked={typeFilter === opt.id}
                    onChange={() => onTypeFilterChange(opt.id as RoleTypeFilter)}
                    className="mt-0.5 h-4 w-4 text-primary border-border focus:ring-primary cursor-pointer"
                  />
                  <div>
                    <p className="font-bold text-primary text-xs">{opt.label}</p>
                    <p className="text-2xs text-muted-foreground mt-0.5">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-border flex items-center justify-between gap-3 bg-surface">
          <Button
            variant="outline"
            size="sm"
            onClick={onReset}
            className="rounded-btn text-xs font-semibold h-10 px-4 cursor-pointer"
          >
            Reset filters
          </Button>
          <Button
            size="sm"
            onClick={onClose}
            className="rounded-btn text-xs font-semibold h-10 px-6 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer"
          >
            Apply filters
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
