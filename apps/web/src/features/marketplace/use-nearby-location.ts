'use client';

import { useEffect, useRef, useState } from 'react';

const LOCATION_TIMEOUT_MS = 15_000;
// A city-scale estimate makes distance ordering misleading for a 10 km search.
const MAX_ACCURACY_METERS = 2_000;

type NearbyLocation = { status: 'idle' | 'pending' } | { status: 'error'; message: string };

export function useNearbyLocation() {
  const [location, setLocation] = useState<NearbyLocation>({ status: 'idle' });
  const pending = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      window.clearTimeout(pending.current);
      pending.current = undefined;
    },
    [],
  );

  function clearLocation() {
    window.clearTimeout(pending.current);
    pending.current = undefined;
    setLocation({ status: 'idle' });
  }

  function locate(onLocated: (point: { lat: number; lng: number }) => void) {
    if (pending.current !== undefined) return;
    if (!window.isSecureContext || !navigator.geolocation) {
      setLocation({
        status: 'error',
        message: 'Device location is unavailable here. Choose a city to keep searching.',
      });
      return;
    }

    setLocation({ status: 'pending' });
    // The browser's timeout starts after the permission prompt has been answered.
    const timer = window.setTimeout(
      () =>
        finish({
          status: 'error',
          message: 'Finding your location took too long. Try again or choose a city.',
        }),
      LOCATION_TIMEOUT_MS,
    );
    pending.current = timer;

    function finish(result: NearbyLocation) {
      if (pending.current !== timer) return;
      window.clearTimeout(timer);
      pending.current = undefined;
      setLocation(result);
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (pending.current !== timer) return;
        if (coords.accuracy > MAX_ACCURACY_METERS) {
          finish({
            status: 'error',
            message: 'Your device could only find an approximate area. Try again or choose a city.',
          });
          return;
        }
        finish({ status: 'idle' });
        onLocated({ lat: coords.latitude, lng: coords.longitude });
      },
      ({ code }) =>
        finish({
          status: 'error',
          message:
            code === 1
              ? 'Location access was denied. Choose a city to keep searching.'
              : 'Your device couldn’t find its location. Try again or choose a city.',
        }),
      { timeout: LOCATION_TIMEOUT_MS, maximumAge: 30_000 },
    );
  }

  return { location, locate, clearLocation };
}
