'use client';

import { Button } from '@salon/ui';
import { Map as MapIcon, MapPin, Search } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import {
  type MarketplacePlace,
  useMarketplaceCities,
  useMarketplaceSearch,
  useMarketplaceStartingCity,
} from '@/features/marketplace/api';
import { MarketplacePlaceSearch } from '@/features/marketplace/components/marketplace-place-search';
import { SearchTreatmentsDrawer } from '@/features/marketplace/components/search-treatments-drawer';
import type { MarketplaceViewport } from '@/features/marketplace/types';
import { useNearbyLocation } from '@/features/marketplace/use-nearby-location';

const MarketplaceResultsMap = dynamic(
  () =>
    import('@/features/marketplace/components/marketplace-results-map')
      .then(({ MarketplaceResultsMap }) => MarketplaceResultsMap)
      .catch(() => ({ onClose }: { onClose: () => void }) => (
        <div className="space-y-2 rounded-card border border-border p-4">
          <p role="status">The map couldn’t open.</p>
          <Button type="button" variant="outline" onClick={onClose}>
            Show list
          </Button>
        </div>
      )),
  { ssr: false, loading: () => <p role="status">Opening map…</p> },
);

export default function MarketplaceSearchPage() {
  return (
    <div className="mx-auto min-h-screen max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <h1 className="text-2xl font-bold text-primary sm:text-3xl">Find a salon</h1>
      <Suspense fallback={<p role="status">Loading search…</p>}>
        <MarketplaceSearchRoute />
      </Suspense>
    </div>
  );
}

function MarketplaceSearchRoute() {
  const params = useSearchParams();
  const city = params.get('city') ?? '';
  const [mapOpen, setMapOpen] = useState(false);
  const [devicePoint, setDevicePoint] = useState<{ lat: number; lng: number } | null>(null);
  return (
    <MarketplaceSearch
      key={city}
      city={city}
      mapOpen={mapOpen}
      setMapOpen={setMapOpen}
      devicePoint={devicePoint}
      setDevicePoint={setDevicePoint}
    />
  );
}

function MarketplaceSearch({
  city,
  mapOpen,
  setMapOpen,
  devicePoint,
  setDevicePoint,
}: {
  city: string;
  mapOpen: boolean;
  setMapOpen: (open: boolean) => void;
  devicePoint: { lat: number; lng: number } | null;
  setDevicePoint: (point: { lat: number; lng: number }) => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const query = params.get('q') ?? '';
  const requestedPage = Number(params.get('page'));
  const cityPage =
    Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 10
      ? requestedPage
      : 1;
  const [treatmentsOpen, setTreatmentsOpen] = useState(false);
  const [nearbyPage, setNearbyPage] = useState(1);
  const [viewport, setViewport] = useState<MarketplaceViewport | null>(null);
  const [ignoreGuess, setIgnoreGuess] = useState(false);
  const [destination, setDestination] = useState<{
    point: { lat: number; lng: number };
    label?: string;
    cityId?: string;
  } | null>(null);
  const { location, locate, clearLocation } = useNearbyLocation();
  const { data: cities = [] } = useMarketplaceCities();
  const mayGuess = !city && !destination && !ignoreGuess && !params.has('where');
  const guess = useMarketplaceStartingCity(mayGuess);
  const inferredCity = mayGuess ? guess.data : null;
  const cityLabel =
    cities.find(({ id }) => id === city.toLowerCase())?.name ?? (city || inferredCity?.name);

  function useMyLocation() {
    locate((point) => {
      setDevicePoint(point);
      setViewport(null);
      setNearbyPage(1);
      setDestination({ point });
    });
  }
  const point = destination?.point;
  const browseCity = destination ? destination.cityId : city || inferredCity?.id;
  const page = point || viewport ? nearbyPage : cityPage;
  const { data, isPending, isFetching, isError, refetch } = useMarketplaceSearch(
    {
      ...(viewport
        ? { viewport, ...(browseCity ? { city: browseCity } : {}) }
        : point
          ? { ...point, city: destination?.cityId }
          : { city: browseCity }),
      q: query.trim().length >= 3 ? query : undefined,
      page,
    },
    !mayGuess || !guess.isPending,
  );
  const items = data?.items ?? [];

  function updateSearch(field: 'city' | 'q' | 'page', value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(field, value);
    else next.delete(field);
    if (field !== 'page') next.delete('page');
    if (field === 'city' && !value) next.set('where', 'any');
    else if (field === 'city') next.delete('where');
    router.push(next.size ? `/search?${next}` : '/search');
  }

  function changePage(nextPage: number) {
    if (point || viewport) setNearbyPage(nextPage);
    else updateSearch('page', String(nextPage));
  }

  function changeCity(nextCity: string) {
    clearLocation();
    // A different city remounts the search. Keep its previous scope until the URL changes.
    if (nextCity === city) {
      setIgnoreGuess(true);
      setDestination(null);
      setViewport(null);
      setNearbyPage(1);
    }
    updateSearch('city', nextCity);
  }

  function selectPlace({ label, lat, lng, cityId }: MarketplacePlace) {
    setIgnoreGuess(true);
    clearLocation();
    setNearbyPage(1);
    setViewport(null);
    setDestination({ label, cityId, point: { lat, lng } });
  }

  function searchViewport(bounds: MarketplaceViewport) {
    const rounded = {
      west: Math.round(bounds.west * 10000) / 10000,
      south: Math.round(bounds.south * 10000) / 10000,
      east: Math.round(bounds.east * 10000) / 10000,
      north: Math.round(bounds.north * 10000) / 10000,
    };
    if (
      viewport &&
      viewport.west === rounded.west &&
      viewport.south === rounded.south &&
      viewport.east === rounded.east &&
      viewport.north === rounded.north
    )
      return;
    setNearbyPage(1);
    setViewport(rounded);
  }

  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          aria-label="Change treatment"
          className="mt-7 flex h-12 items-center gap-2 rounded-input border border-border bg-surface-faded px-3 text-left text-sm text-primary"
          onClick={() => setTreatmentsOpen(true)}
        >
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate">{query || 'All treatments'}</span>
        </button>
        <MarketplacePlaceSearch
          selectedPlace={destination ? (destination.label ?? 'My current location') : cityLabel}
          placeSelected={Boolean(destination?.label)}
          openOnMount={params.get('where') === '1'}
          onSelect={selectPlace}
          onCity={changeCity}
          onLocate={useMyLocation}
          onClear={() => changeCity('')}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {inferredCity && (
          <p className="text-sm text-muted-foreground">
            Browsing {inferredCity.name} · Approximate location
          </p>
        )}
        {location.status === 'pending' && <p role="status">Finding your location…</p>}
        {location.status === 'error' && (
          <p role="status" className="text-sm text-muted-foreground">
            {location.message}
          </p>
        )}
        {point && !viewport && (
          <p role="status" className="text-sm text-muted-foreground">
            {destination.label ? 'Around the selected place' : 'Near your current location'}
            {' · Within 10 km · Closest first'}
          </p>
        )}
      </div>

      {isPending && !viewport ? (
        <p role="status" className="text-sm text-muted-foreground">
          Looking for salons…
        </p>
      ) : isError && !viewport ? (
        <div role="alert" className="space-y-3 rounded-card border border-border bg-surface p-5">
          <p className="text-sm text-primary">
            Salons couldn’t load. Try again to repeat your search.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 && !viewport ? (
        <div className="space-y-2 rounded-card border border-border bg-surface p-5">
          <h2 className="font-semibold text-primary">No salons found</h2>
          <p className="text-sm text-muted-foreground">
            {point
              ? 'No matches within 10 km. Try a city or a different treatment.'
              : 'Try a different city or treatment.'}
          </p>
        </div>
      ) : (
        <section aria-label="Search results" className="space-y-3">
          {viewport && isError && (
            <div role="alert" className="flex items-center gap-2">
              <p>Results for this area couldn’t load.</p>
              <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>
                Try again
              </Button>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm text-muted-foreground">
              {isPending
                ? 'Looking for salons in this area…'
                : `Showing ${items.length} of ${data?.meta.total ?? items.length} locations`}
            </p>
            <Button
              type="button"
              variant="outline"
              aria-expanded={mapOpen}
              onClick={() => setMapOpen(!mapOpen)}
            >
              <MapIcon className="size-4" aria-hidden="true" />
              {mapOpen ? (
                <>
                  <span className="lg:hidden">Show list</span>
                  <span className="hidden lg:inline">Hide map</span>
                </>
              ) : (
                'Show map'
              )}
            </Button>
          </div>
          <div
            className={
              mapOpen
                ? 'lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start lg:gap-5'
                : undefined
            }
          >
            <ul className={mapOpen ? 'hidden gap-3 lg:grid' : 'grid gap-3 sm:grid-cols-2'}>
              {viewport && !isPending && !isError && items.length === 0 && (
                <li className="rounded-card border border-border bg-surface p-4">
                  No salons found in this area.
                </li>
              )}
              {items.map((branch) => (
                <li
                  key={branch.branchId}
                  className="rounded-card border border-border bg-surface p-4"
                >
                  <Link
                    className="font-semibold text-primary hover:underline"
                    href={`/a/${branch.businessSlug}?branchId=${branch.branchId}`}
                  >
                    {branch.businessName}
                  </Link>
                  <p className="mt-1 text-sm text-primary">{branch.branchName}</p>
                  <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
                    <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    {[branch.addressLine1, branch.city].filter(Boolean).join(', ')}
                  </p>
                  {branch.distanceMeters != null && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {branch.distanceMeters < 1000
                        ? 'Less than 1 km away'
                        : `About ${Math.round(branch.distanceMeters / 1000)} km away`}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            {mapOpen && (
              <MarketplaceResultsMap
                key={JSON.stringify([browseCity, destination?.point])}
                items={items}
                searching={isFetching}
                onViewport={searchViewport}
                onClose={() => setMapOpen(false)}
                userPoint={devicePoint}
                onLocate={() => locate(setDevicePoint)}
                nearby={Boolean(point && !destination?.label)}
                locating={location.status === 'pending'}
              />
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {page > 1 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => changePage(page - 1)}
              >
                Previous page
              </Button>
            )}
            {data && page < 10 && data.meta.offset + data.meta.limit < data.meta.total && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => changePage(page + 1)}
              >
                Next page
              </Button>
            )}
          </div>
        </section>
      )}

      <SearchTreatmentsDrawer
        isOpen={treatmentsOpen}
        onClose={() => setTreatmentsOpen(false)}
        onSelectTreatment={(item) => {
          setNearbyPage(1);
          const treatment = item.trim();
          updateSearch('q', treatment === 'All treatments' ? '' : treatment);
        }}
      />
    </>
  );
}
