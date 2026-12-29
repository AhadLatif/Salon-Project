import { Crown, Eye, Flame, Heart, Scissors, Sparkles, Zap } from 'lucide-react';
import Link from 'next/link';
import type { ComponentType } from 'react';
import { marketplaceSearchHref } from '../search-link';
import type { MarketplaceCategoryFilter } from '../types';

export interface CategoryItem {
  id: MarketplaceCategoryFilter;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

export const MARKETPLACE_CATEGORIES: CategoryItem[] = [
  { id: 'all', label: 'All treatments', icon: Sparkles },
  { id: 'hair', label: 'Hair', icon: Scissors },
  { id: 'nails', label: 'Nails', icon: Zap },
  { id: 'barbershop', label: 'Barbershop', icon: Crown },
  { id: 'spa', label: 'Spa & Wellness', icon: Flame },
  { id: 'brows-lashes', label: 'Brows & Lashes', icon: Eye },
  { id: 'facials', label: 'Facials', icon: Heart },
];

export function MarketplaceCategoryRail() {
  return (
    <nav
      className="flex items-center gap-2 overflow-x-auto no-scrollbar py-2 -mx-4 px-4 sm:-mx-6 sm:px-6"
      aria-label="Browse treatments by category"
    >
      {MARKETPLACE_CATEGORIES.map(({ id, label, icon: Icon }) => (
        <Link
          key={id}
          href={marketplaceSearchHref(label, '')}
          className="inline-flex items-center gap-2 shrink-0 rounded-pill border border-border bg-surface px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-surface-faded hover:text-primary"
        >
          <Icon className="size-3.5" aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
