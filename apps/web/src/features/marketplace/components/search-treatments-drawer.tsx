'use client';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@salon/ui';
import { Clock, Search } from 'lucide-react';
import { useState } from 'react';
import { MARKETPLACE_CATEGORIES } from './marketplace-category-rail';

interface SearchTreatmentsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTreatment: (treatment: string) => void;
}

export function SearchTreatmentsDrawer({
  isOpen,
  onClose,
  onSelectTreatment,
}: SearchTreatmentsDrawerProps) {
  const [query, setQuery] = useState('');
  const recentSearches = ['Haircut', 'Blow-Dry', 'Nails', 'Fade'];

  const filteredCategories = MARKETPLACE_CATEGORIES.filter((c) =>
    c.label.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg gap-0">
        {/* Header */}
        <DialogHeader className="flex flex-row items-center justify-between pb-3 pr-8 border-b border-border space-y-0">
          <DialogTitle className="text-base font-bold text-primary">Search Treatments</DialogTitle>
        </DialogHeader>

        {/* Search Input Box */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = query.trim();
            if (!trimmed) return;
            onSelectTreatment(trimmed);
            onClose();
          }}
          className="mt-4 flex items-center gap-2 rounded-input border border-border bg-surface-faded px-3 h-11 focus-within:border-primary transition-colors"
        >
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search salon, treatment, or service..."
            className="flex-1 bg-transparent text-xs font-medium text-primary placeholder:text-muted-foreground focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-2xs text-muted-foreground hover:text-primary cursor-pointer"
            >
              Clear
            </button>
          )}
        </form>

        {/* Direct custom query search action */}
        {query.trim().length > 0 && (
          <button
            type="button"
            onClick={() => {
              onSelectTreatment(query.trim());
              onClose();
            }}
            className="mt-3 flex w-full items-center gap-3 rounded-md border border-border bg-surface-faded px-3 py-2.5 text-left text-xs font-semibold text-primary hover:bg-gray-100 transition-colors cursor-pointer"
          >
            <Search className="h-4 w-4 text-primary shrink-0" />
            <span className="truncate">Search for &ldquo;{query.trim()}&rdquo;</span>
          </button>
        )}

        {/* Recent Searches (Matching Search-mobile-1.png) */}
        {!query && (
          <div className="mt-5 space-y-2">
            <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
              Recents
            </span>
            <div className="flex flex-wrap gap-2">
              {recentSearches.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    onSelectTreatment(item);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface px-3 py-1.5 text-xs font-medium text-primary hover:bg-surface-faded transition-colors cursor-pointer touch-manipulation"
                >
                  <Clock className="h-3 w-3 text-muted-foreground" />
                  <span>{item}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Treatments Category List */}
        <div className="mt-5 space-y-2">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            Categories
          </span>
          <div className="divide-y divide-border/60">
            {filteredCategories.map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onSelectTreatment(cat.label);
                    onClose();
                  }}
                  className="flex w-full items-center gap-3 py-3 text-left hover:bg-surface-faded px-2 rounded-md transition-colors cursor-pointer touch-manipulation"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-faded text-primary">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="flex-1 text-xs font-semibold text-primary">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
