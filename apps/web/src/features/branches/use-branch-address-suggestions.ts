'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSession } from '@/features/auth/session';
import { useActiveBusiness } from '@/features/business/context';
import { LOOKUP_DEBOUNCE_MS, meteredLookupOptions } from '@/lib/metered-lookup';
import { BranchApiError, fetchAddressSuggestions } from './api';

const suggestionKey = (scope: string, term: string | null) =>
  ['branch-address-suggestions', scope, term] as const;

export function useBranchAddressSuggestions({
  street,
  city,
  countryCode,
  enabled,
}: {
  street: string;
  city: string;
  countryCode: string;
  enabled: boolean;
}) {
  const { user } = useSession();
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id;
  return useAddressSuggestions({
    street,
    city,
    countryCode,
    enabled: enabled && Boolean(user && businessId),
    identity: JSON.stringify([user?.id, businessId]),
    lookup: (term, signal) => {
      if (!businessId) throw new Error('No active business selected');
      return fetchAddressSuggestions(businessId, term, countryCode, city, signal);
    },
  });
}

export function useAddressSuggestions({
  street,
  city,
  countryCode,
  enabled,
  identity,
  lookup: fetchSuggestions,
}: {
  street: string;
  city: string;
  countryCode: string;
  enabled: boolean;
  identity: string;
  lookup: (term: string, signal: AbortSignal) => ReturnType<typeof fetchAddressSuggestions>;
}) {
  const scope = JSON.stringify([identity, countryCode, city]);
  const [editingScope, setEditingScope] = useState<string | null>(null);
  const [debounced, setDebounced] = useState<{ scope: string; term: string } | null>(null);
  const term = street.trim();

  const canSearch =
    enabled &&
    scope === editingScope &&
    /^[A-Z]{2}$/.test(countryCode) &&
    city.length <= 100 &&
    term.length >= 3 &&
    term.length <= 160;

  useEffect(() => {
    if (!canSearch) return;
    const timer = setTimeout(() => setDebounced({ scope, term }), LOOKUP_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [canSearch, scope, term]);

  const ready = canSearch && debounced?.scope === scope && debounced.term === term;
  const lookup = useQuery({
    queryKey: suggestionKey(scope, ready ? term : null),
    enabled: ready,
    queryFn: ({ signal }) => fetchSuggestions(term, signal),
    // Optional lookups should fail promptly offline instead of queuing until reconnect.
    ...meteredLookupOptions,
  });

  const matches = ready && lookup.isSuccess ? lookup.data : [];

  let status = '';
  if (canSearch) {
    if (!ready || lookup.isFetching) status = 'Finding addresses…';
    else if (lookup.isError) {
      status =
        lookup.error instanceof BranchApiError && lookup.error.status === 429
          ? 'Too many searches. Wait a moment or enter the address manually.'
          : 'Suggestions unavailable. Enter the address manually.';
    } else if (matches.length === 0) {
      status = 'No matches. Try another spelling or enter the address manually.';
    } else {
      status = `${matches.length} suggestions. Use arrow keys to choose.`;
    }
  }

  return {
    matches,
    status,
    isEditing: canSearch,
    startSearch() {
      setEditingScope(enabled ? scope : null);
    },
    stopSearch() {
      setEditingScope(null);
      setDebounced(null);
    },
  };
}
