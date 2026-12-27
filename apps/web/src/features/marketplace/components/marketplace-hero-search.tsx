'use client';

import { Button } from '@salon/ui';
import { ChevronRight, MapPin, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { marketplaceSearchHref } from '../search-link';

interface MarketplaceHeroSearchProps {
  onOpenTreatmentsModal?: () => void;
  initialTreatment?: string;
}

export function MarketplaceHeroSearch({
  onOpenTreatmentsModal,
  initialTreatment = 'All treatments',
}: MarketplaceHeroSearchProps) {
  const router = useRouter();
  const treatment = initialTreatment;

  const handleSearchSubmit = () => router.push(marketplaceSearchHref(treatment, ''));

  return (
    <div className="relative w-full rounded-card border border-border bg-surface p-4 sm:p-6 shadow-md">
      <div className="space-y-2 mb-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-primary">
          Book local selfcare services
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Discover top-rated salons, barbers, medspas, and wellness studios trusted by thousands.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {/* Treatment Trigger */}
        <button
          type="button"
          onClick={onOpenTreatmentsModal ?? handleSearchSubmit}
          className="flex h-12 w-full items-center justify-between rounded-input border border-border bg-surface-faded px-3.5 text-left text-xs font-medium text-primary hover:bg-gray-100 transition-colors cursor-pointer select-none touch-manipulation"
          aria-label="Select treatment"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Search className="h-4 w-4 text-muted-foreground shrink-0" />
            <span className="truncate">{treatment}</span>
          </div>
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0 md:hidden" />
        </button>

        <Link
          href={marketplaceSearchHref(treatment, '', true)}
          className="flex h-12 items-center gap-2 rounded-input border border-border bg-surface-faded px-3.5 text-sm text-primary"
        >
          <MapPin className="size-4 text-muted-foreground" aria-hidden="true" />
          Where?
        </Link>
      </div>

      {/* Primary Search Button (Mobile Pill) */}
      <div className="mt-3">
        <Button
          type="button"
          size="lg"
          onClick={handleSearchSubmit}
          className="w-full rounded-btn bg-primary text-primary-foreground hover:bg-gray-800 font-bold text-sm h-12 shadow-sm cursor-pointer"
        >
          Search Salons
        </Button>
      </div>
    </div>
  );
}
