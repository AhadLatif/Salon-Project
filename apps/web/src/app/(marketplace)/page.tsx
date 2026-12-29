'use client';

import { Button } from '@salon/ui';
import { ArrowRight, Building2, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useMarketplaceBusinesses } from '@/features/marketplace/api';
import { MarketplaceCategoryRail } from '@/features/marketplace/components/marketplace-category-rail';
import { MarketplaceHeroSearch } from '@/features/marketplace/components/marketplace-hero-search';
import { SearchTreatmentsDrawer } from '@/features/marketplace/components/search-treatments-drawer';
import { VenueCard } from '@/features/marketplace/components/venue-card';
import { VenueFeedRail } from '@/features/marketplace/components/venue-feed-rail';
import { marketplaceSearchHref } from '@/features/marketplace/search-link';

export default function MarketplacePage() {
  const router = useRouter();
  const [isTreatmentDrawerOpen, setIsTreatmentDrawerOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useMarketplaceBusinesses({ limit: 12 });
  const businesses = data?.businesses ?? [];

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Hero Header Area (Matching Mobile-Home.png) */}
      <section className="bg-gradient-to-b from-surface-faded/70 via-surface to-gray-50 pt-6 pb-4 px-4 sm:px-6 lg:px-8 border-b border-border/50">
        <div className="mx-auto max-w-7xl">
          <MarketplaceHeroSearch onOpenTreatmentsModal={() => setIsTreatmentDrawerOpen(true)} />

          <div className="mt-6">
            <MarketplaceCategoryRail />
          </div>
        </div>
      </section>

      {/* Main Discover Feeds */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 space-y-8">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-72 rounded-card border border-border bg-surface p-4 animate-pulse space-y-3"
              >
                <div className="h-40 bg-surface-faded rounded-md w-full" />
                <div className="h-4 bg-surface-faded rounded-btn w-3/4" />
                <div className="h-3 bg-surface-faded rounded-btn w-1/2" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="space-y-3 rounded-card border border-border bg-surface p-6" role="alert">
            <p>Could not load salons.</p>
            <Button type="button" variant="outline" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : businesses.length > 0 ? (
          <VenueFeedRail title="Browse salons" viewAllHref="/search">
            {businesses.map((business) => (
              <VenueCard key={business.id} business={business} />
            ))}
          </VenueFeedRail>
        ) : (
          <p className="rounded-card border border-border bg-surface p-6 text-muted-foreground">
            No published salons are available yet.
          </p>
        )}

        {/* For Salon Owners Banner */}
        <section className="rounded-card border border-border bg-gradient-to-r from-gray-950 via-gray-900 to-gray-950 p-6 sm:p-10 text-white shadow-md">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-white/20 bg-white/10 px-3 py-0.5 text-2xs font-bold tracking-wider uppercase">
                <Sparkles className="h-3 w-3" />
                Salon Platform for Partners
              </span>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                Are you a Salon Owner, Barber or Stylist?
              </h2>
              <p className="text-xs text-white/80 leading-relaxed">
                Run your business on Salon Platform. Get calendar scheduling, online bookings,
                multi-staff rosters, and client CRM management in one place.
              </p>
            </div>

            <Button
              asChild
              size="lg"
              className="rounded-btn bg-white text-gray-950 hover:bg-gray-100 font-bold shrink-0 gap-2 h-11 px-5"
            >
              <Link href="/for-business">
                <Building2 className="h-4 w-4 text-gray-950" />
                <span>Set Up Salon Workspace</span>
                <ArrowRight className="h-4 w-4 text-gray-950" />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      {/* Slide-Up Treatments Picker (Matching Search-mobile-1.png) */}
      <SearchTreatmentsDrawer
        isOpen={isTreatmentDrawerOpen}
        onClose={() => setIsTreatmentDrawerOpen(false)}
        onSelectTreatment={(treatment) => router.push(marketplaceSearchHref(treatment, ''))}
      />
    </div>
  );
}
