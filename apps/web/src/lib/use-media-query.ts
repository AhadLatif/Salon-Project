'use client';

import { useSyncExternalStore } from 'react';

/**
 * SSR-safe, React 18/19 concurrent-safe media query hook using useSyncExternalStore.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = (callback: () => void) => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return () => {};
    }
    const matchMedia = window.matchMedia(query);
    matchMedia.addEventListener('change', callback);
    return () => matchMedia.removeEventListener('change', callback);
  };

  const getSnapshot = () => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia(query).matches;
  };

  const getServerSnapshot = () => false;

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Canonical mobile viewport check (< 768px, matching Tailwind's `< md:`)
 */
export function useIsMobile(): boolean {
  return useMediaQuery('(max-width: 767px)');
}
