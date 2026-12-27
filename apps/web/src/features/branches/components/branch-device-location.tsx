'use client';

import { Button } from '@salon/ui';
import { LocateFixed } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { type BranchLocationAddress, fetchBranchAddressFromLocation } from '../api';
import type { BranchPoint } from './branch-pin-picker';

type LocationResult = { point: BranchPoint; address: BranchLocationAddress | null };

export function BranchDeviceLocation({
  businessId,
  lookupAddress,
  onUse,
}: {
  businessId?: string;
  lookupAddress?: (
    point: BranchPoint,
    signal: AbortSignal,
  ) => Promise<BranchLocationAddress | null>;
  onUse: (point: BranchPoint, address: BranchLocationAddress | null) => void;
}) {
  const requestRef = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [retryWithHighAccuracy, setRetryWithHighAccuracy] = useState(false);
  const [result, setResult] = useState<LocationResult | null>(null);

  useEffect(
    () => () => {
      requestRef.current?.abort();
      requestRef.current = null;
    },
    [],
  );

  function locate() {
    if ((!businessId && !lookupAddress) || requestRef.current) return;
    setError('');
    setResult(null);
    if (!window.isSecureContext) {
      setError('Open this page over HTTPS to use device location, or enter the street address.');
      return;
    }
    if (!navigator.geolocation) {
      setError(
        'This browser doesn’t support device location here. You can enter the street address.',
      );
      return;
    }

    const request = new AbortController();
    requestRef.current = request;
    setPending(true);
    function finish() {
      if (request.signal.aborted) return;
      requestRef.current = null;
      setPending(false);
    }

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        if (request.signal.aborted) return;
        setRetryWithHighAccuracy(false);
        const point = { latitude: coords.latitude, longitude: coords.longitude };
        const deadline = setTimeout(() => request.abort(), 8_000);
        let address: BranchLocationAddress | null = null;
        try {
          address = lookupAddress
            ? await lookupAddress(point, request.signal)
            : businessId
              ? await fetchBranchAddressFromLocation(businessId, point, request.signal)
              : null;
        } catch {
          // The device point remains usable when the address service is unavailable.
        } finally {
          clearTimeout(deadline);
        }
        if (requestRef.current !== request) return;
        setResult({ point, address });
        requestRef.current = null;
        setPending(false);
      },
      (failure) => {
        if (request.signal.aborted) return;
        setRetryWithHighAccuracy(failure.code !== 1);
        setError(
          failure.code === 1
            ? 'Location access was denied. You can enter the street address instead.'
            : failure.code === 3
              ? 'Your device took too long to find its location. Try again or enter the street address.'
              : 'Your device couldn’t find its location. Check that location services are on, then try again or enter the street address.',
        );
        finish();
      },
      {
        timeout: 20_000,
        maximumAge: retryWithHighAccuracy ? 0 : 30_000,
        enableHighAccuracy: retryWithHighAccuracy,
      },
    );
  }

  function acceptLocation(address: BranchLocationAddress | null) {
    if (!result) return;
    onUse(result.point, address);
    setResult(null);
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={locate}
        disabled={(!businessId && !lookupAddress) || pending}
      >
        <LocateFixed className="size-4" aria-hidden="true" />
        {pending ? 'Finding your location…' : 'Use my current location'}
      </Button>
      <p className="text-xs text-muted-foreground">Use this when you’re at the salon.</p>
      {error && (
        <p role="status" className="text-sm text-muted-foreground">
          {error}
        </p>
      )}
      {result && (
        <div className="space-y-2 rounded-card border border-border p-3">
          <p role="status" className="text-sm text-primary">
            {result.address
              ? `${result.address.addressLine1}, ${result.address.city}`
              : 'We found your spot, but couldn’t find a street address. You can enter it yourself.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {result.address && (
              <Button type="button" size="sm" onClick={() => acceptLocation(result.address)}>
                Use this address
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={() => acceptLocation(null)}>
              Use map pin only
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setResult(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
