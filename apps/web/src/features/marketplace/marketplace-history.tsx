'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { type MouseEvent, type ReactNode, type RefObject, Suspense, useEffect, useRef } from 'react';
import s from './marketplace-history.module.css';

const historyKey = 'salonMarketplaceBack';

export function replaceMarketplaceUrl(url: URL) {
  window.history.replaceState({ [historyKey]: window.history.state?.[historyKey] }, '', url);
}
type Trace = { from: string; to: string };
type HistoryEntry = { index: number; url: string | null };
type BrowserNavigation = {
  canGoBack: boolean;
  currentEntry: HistoryEntry | null;
  entries(): HistoryEntry[];
};

export function isMarketplacePath(pathname: string) {
  return (
    ['/', '/marketplace', '/saved', '/my-bookings', '/book-again'].includes(pathname) ||
    /^\/studios\/[^/]+(?:\/booking)?$/.test(pathname)
  );
}

function marketplaceUrl(href: string, origin: string): URL | null {
  try {
    const url = new URL(href, origin);
    return url.origin === origin && isMarketplacePath(url.pathname) ? url : null;
  } catch {
    return null;
  }
}

export function getMarketplaceBackTarget() {
  const { origin, pathname } = window.location;
  const navigation = (window as Window & { navigation?: BrowserNavigation }).navigation;
  if (navigation) {
    if (!navigation.canGoBack || !navigation.currentEntry) return null;
    const previousIndex = navigation.currentEntry.index - 1;
    const previous = navigation.entries().find((entry) => entry.index === previousIndex)?.url;
    return previous ? marketplaceUrl(previous, origin) : null;
  }

  const trace = window.history.state?.[historyKey] as Trace | undefined;
  return trace?.to === pathname ? marketplaceUrl(trace.from, origin) : null;
}


function EntryTrace({ pending }: { pending: RefObject<Trace | null> }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();

  useEffect(() => {
    const target = pathname + (query ? `?${query}` : '');
    const trace = pending.current;
    if (trace?.to !== target) return;
    pending.current = null;
    window.history.replaceState({
      ...window.history.state,
      [historyKey]: { from: trace.from, to: pathname },
    }, '');
  }, [pathname, query, pending]);

  return null;
}

/** Record marketplace link ancestry where the browser cannot expose its history entries. */
export function MarketplaceHistory({ children }: { children: ReactNode }) {
  const pending = useRef<Trace | null>(null);

  useEffect(() => {
    function pop() {
      pending.current = null;
    }
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, []);

  function capture(event: MouseEvent<HTMLDivElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(anchor instanceof HTMLAnchorElement) || (anchor.target && anchor.target !== '_self') ||
        anchor.hasAttribute('download')) return;
    const from = new URL(window.location.href);
    const to = marketplaceUrl(anchor.href, from.origin);
    pending.current = to && isMarketplacePath(from.pathname) &&
      from.pathname + from.search !== to.pathname + to.search
      ? { from: from.href, to: to.pathname + (to.search ? '?' + to.searchParams.toString() : '') }
      : null;
  }

  return (
    <div className={s.historyRoot} onClickCapture={capture}>
      <Suspense fallback={null}>
        <EntryTrace pending={pending} />
      </Suspense>
      {children}
    </div>
  );
}
