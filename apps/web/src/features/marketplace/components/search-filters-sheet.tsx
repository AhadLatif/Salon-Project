'use client';

import { Button, cn, Dialog, DialogContent, DialogHeader, DialogTitle } from '@salon/ui';
import { Award, Compass, Heart, Star } from 'lucide-react';
import { useState } from 'react';

export interface FilterState {
  tab: 'venues' | 'professionals';
  sort: 'best' | 'distance' | 'rating';
  radiusKm: number;
  featuredOnly: boolean;
}

interface SearchFiltersSheetProps {
  isOpen: boolean;
  onClose: () => void;
  filters: FilterState;
  onApplyFilters: (newFilters: FilterState) => void;
  resultCount?: number;
}

export function SearchFiltersSheet({
  isOpen,
  onClose,
  filters,
  onApplyFilters,
  resultCount = 0,
}: SearchFiltersSheetProps) {
  const [draft, setDraft] = useState<FilterState>(filters);

  const handleClear = () => {
    setDraft({
      tab: 'venues',
      sort: 'best',
      radiusKm: 25,
      featuredOnly: false,
    });
  };

  const handleApply = () => {
    onApplyFilters(draft);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md gap-0">
        {/* Header */}
        <DialogHeader className="flex flex-row items-center justify-between pb-3 pr-8 border-b border-border space-y-0">
          <DialogTitle className="text-base font-bold text-primary">Filters</DialogTitle>
        </DialogHeader>

        <div className="mt-4 space-y-6">
          {/* Segmented Tab: Venues vs Professionals */}
          <div className="flex h-11 w-full rounded-input border border-border bg-surface-faded p-1">
            <button
              type="button"
              onClick={() => setDraft({ ...draft, tab: 'venues' })}
              className={cn(
                'flex-1 rounded-md text-xs font-bold transition-colors cursor-pointer',
                draft.tab === 'venues'
                  ? 'bg-surface text-primary shadow-sm'
                  : 'text-muted-foreground hover:text-primary',
              )}
            >
              Venues
            </button>
            <button
              type="button"
              onClick={() => setDraft({ ...draft, tab: 'professionals' })}
              className={cn(
                'flex-1 rounded-md text-xs font-bold transition-colors cursor-pointer',
                draft.tab === 'professionals'
                  ? 'bg-surface text-primary shadow-sm'
                  : 'text-muted-foreground hover:text-primary',
              )}
            >
              Professionals
            </button>
          </div>

          {/* Sort By (Matching Filter-popup-1.png) */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-primary block">Sort by</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'best', label: 'Best match', icon: Heart },
                { id: 'distance', label: 'Nearest', icon: Compass },
                { id: 'rating', label: 'Top rated', icon: Star },
              ].map((item) => {
                const isSelected = draft.sort === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, sort: item.id as FilterState['sort'] })}
                    className={cn(
                      'flex flex-col items-center justify-center p-3 rounded-card border text-center transition-colors cursor-pointer gap-1.5',
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                        : 'border-border bg-surface text-muted-foreground hover:bg-surface-faded hover:text-primary',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="text-2xs font-bold">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Max Distance Filter */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-primary">Distance</span>
              <span className="text-xs text-muted-foreground">Within {draft.radiusKm} km</span>
            </div>
            <div className="flex gap-2">
              {[5, 15, 25, 50].map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => setDraft({ ...draft, radiusKm: km })}
                  className={cn(
                    'flex-1 py-2 text-xs font-semibold rounded-pill border transition-colors cursor-pointer',
                    draft.radiusKm === km
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-surface text-muted-foreground hover:bg-surface-faded',
                  )}
                >
                  {km} km
                </button>
              ))}
            </div>
          </div>

          {/* Standout Venues Toggle Card */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-primary">Standout venues</span>
            <button
              type="button"
              onClick={() => setDraft({ ...draft, featuredOnly: !draft.featuredOnly })}
              className={cn(
                'flex w-full items-center gap-3 rounded-card border p-3.5 text-left transition-colors cursor-pointer',
                draft.featuredOnly
                  ? 'border-primary bg-primary/5'
                  : 'border-border bg-surface hover:bg-surface-faded',
              )}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-faded text-primary">
                <Award className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <span className="text-xs font-bold text-primary block">
                  Featured & Best in Class
                </span>
                <span className="text-2xs text-muted-foreground block">
                  Only show venues with verified badges and top ratings
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Action Footer */}
        <div className="mt-8 flex items-center justify-between gap-3 pt-4 border-t border-border">
          <Button
            type="button"
            variant="outline"
            onClick={handleClear}
            className="rounded-btn text-xs font-semibold h-11 px-5 border-border cursor-pointer"
          >
            Clear all
          </Button>

          <Button
            type="button"
            onClick={handleApply}
            className="rounded-btn bg-primary text-primary-foreground hover:bg-gray-800 text-xs font-bold h-11 px-6 shadow-sm flex-1 cursor-pointer"
          >
            Show {resultCount > 0 ? `${resultCount} ` : ''}venues
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
