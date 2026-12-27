'use client';

import { LocateFixed, MapPin } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LOOKUP_DEBOUNCE_MS } from '@/lib/metered-lookup';
import {
  MarketplaceApiError,
  type MarketplacePlace,
  useMarketplaceCities,
  useMarketplacePlaceSuggestions,
} from '../api';

export function MarketplacePlaceSearch({
  selectedPlace,
  placeSelected,
  openOnMount,
  onSelect,
  onCity,
  onLocate,
  onClear,
}: {
  selectedPlace?: string | undefined;
  placeSelected: boolean;
  openOnMount: boolean;
  onSelect: (place: MarketplacePlace) => void;
  onCity: (cityId: string) => void;
  onLocate: () => void;
  onClear: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(openOnMount);
  const [composing, setComposing] = useState(false);
  const [settled, setSettled] = useState('');
  const term = draft.trim().replace(/\s+/g, ' ');
  const { data: cities = [], isPending: citiesLoading } = useMarketplaceCities();
  const normalized = term.toLowerCase();
  const matchedCities =
    editing && !composing && normalized.length >= 2
      ? cities.filter(({ name }) => name.toLowerCase().startsWith(normalized))
      : [];
  const eligible =
    editing && !composing && !citiesLoading && !matchedCities.length && term.length >= 3;
  const ready = eligible && settled === term;
  const lookup = useMarketplacePlaceSuggestions(ready ? term : '');
  const suggestions = ready && lookup.isSuccess ? lookup.data : [];

  useEffect(() => {
    if (!eligible) return;
    const timer = setTimeout(() => setSettled(term), LOOKUP_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [eligible, term]);

  useEffect(() => {
    if (openOnMount) input.current?.focus({ preventScroll: true });
  }, [openOnMount]);

  function apply(action: () => void) {
    input.current?.focus({ preventScroll: true });
    setEditing(false);
    setDraft('');
    action();
  }

  let status = '';
  if (eligible) {
    if (!ready || lookup.isFetching) status = 'Finding places…';
    else if (lookup.isError)
      status =
        lookup.error instanceof MarketplaceApiError && lookup.error.status === 429
          ? 'Place search is busy. Try later or choose a city.'
          : 'Place suggestions are unavailable. You can still choose a city.';
    else if (lookup.data?.length === 0)
      status = 'No matching places in supported cities. Try a city name or another place.';
    else if (lookup.data?.length) status = `${lookup.data.length} suggestions available.`;
  }

  return (
    <fieldset
      aria-label="Search location"
      className="min-w-0 space-y-2"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setEditing(false);
      }}
    >
      <label htmlFor="marketplace-place" className="block text-sm font-medium text-primary">
        Where?
      </label>
      <input
        ref={input}
        id="marketplace-place"
        type="search"
        maxLength={100}
        autoComplete="off"
        placeholder="City, area or landmark"
        className="h-12 w-full rounded-input border border-border bg-surface px-3 text-sm text-primary"
        value={editing ? draft : (selectedPlace ?? '')}
        onFocus={() => setEditing(true)}
        onClick={() => setEditing(true)}
        onChange={(event) => {
          setDraft(event.target.value);
          setEditing(true);
        }}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={() => setComposing(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setEditing(false);
          if (event.key === 'Enter' && matchedCities.length === 1) {
            const city = matchedCities[0];
            if (city) apply(() => onCity(city.id));
          }
        }}
      />
      {editing && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="flex min-h-11 items-center gap-2 rounded-btn border border-border px-3 text-sm font-medium text-primary"
            onClick={() => apply(onLocate)}
          >
            <LocateFixed className="size-4" aria-hidden="true" />
            Use my current location
          </button>
          {selectedPlace && (
            <button
              type="button"
              className="min-h-11 rounded-btn px-3 text-sm text-primary underline"
              onClick={() => apply(onClear)}
            >
              Clear location
            </button>
          )}
        </div>
      )}
      {matchedCities.length > 0 && (
        <ul aria-label="City suggestions" className="rounded-card border border-border bg-surface">
          {matchedCities.map(({ id, name }) => (
            <li key={id}>
              <button
                type="button"
                className="min-h-11 w-full px-3 text-left text-sm text-primary hover:bg-surface-faded"
                onClick={() => apply(() => onCity(id))}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {status && (
        <p role="status" className="text-xs text-muted-foreground">
          {status}
        </p>
      )}
      {suggestions.length > 0 && (
        <ul aria-label="Place suggestions" className="rounded-card border border-border bg-surface">
          {suggestions.map((place) => (
            <li key={JSON.stringify([place.label, place.lat, place.lng])}>
              <button
                type="button"
                className="flex min-h-11 w-full items-center gap-2 rounded-input px-3 py-2 text-left text-sm text-primary hover:bg-surface-faded focus-visible:bg-surface-faded"
                onClick={() => apply(() => onSelect(place))}
              >
                <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span>
                  {place.label}
                  <span className="block text-xs text-muted-foreground">{place.cityName}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {(placeSelected || suggestions.length > 0) && (
        <p className="text-xs text-muted-foreground">
          <a href="https://www.geoapify.com/" className="underline">
            Powered by Geoapify
          </a>
          {' · '}
          <a href="https://www.openstreetmap.org/copyright" className="underline">
            © OpenStreetMap contributors
          </a>
        </p>
      )}
    </fieldset>
  );
}
