'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import { Button } from '@salon/ui';
import { LocateFixed } from 'lucide-react';
import { LngLatBounds, Map as MapLibreMap, Marker, NavigationControl } from 'maplibre-gl';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LOCATION_BASEMAP } from '@/lib/location-map';
import type { MarketplaceSearchResultItem, MarketplaceViewport } from '../types';

type MapPoint = [longitude: number, latitude: number];

function branchPoint({ latitude, longitude }: MarketplaceSearchResultItem): MapPoint | null {
  if (!latitude?.trim() || !longitude?.trim()) return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    ? [lng, lat]
    : null;
}

export function MarketplaceResultsMap({
  items,
  onClose,
  userPoint,
  onLocate,
  locating,
  nearby,
  onViewport,
  searching,
}: {
  items: MarketplaceSearchResultItem[];
  onClose: () => void;
  userPoint: { lat: number; lng: number } | null;
  onLocate: () => void;
  locating: boolean;
  nearby: boolean;
  onViewport?: ((viewport: MarketplaceViewport) => void) | undefined;
  searching: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const recenterOnFix = useRef(false);
  const mountedMap = useRef<MapLibreMap | null>(null);
  function recenter() {
    if (userPoint) {
      readyMap?.jumpTo({ center: [userPoint.lng, userPoint.lat], zoom: 15 });
    } else {
      recenterOnFix.current = true;
      onLocate();
    }
  }
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mapState, setMapState] = useState<MapLibreMap | 'unavailable' | null>(null);
  const readyMap = mapState === 'unavailable' ? null : mapState;
  const pins = useMemo(
    () =>
      items.flatMap((branch) => {
        const point = branchPoint(branch);
        return point ? [{ branch, point }] : [];
      }),
    [items],
  );
  const selected = pins.find(({ branch }) => branch.branchId === selectedId)?.branch;

  const [initial] = useState(() => ({ pins, userPoint: nearby ? userPoint : null }));
  const viewportCallback = useRef(onViewport);
  const [zoomTooWide, setZoomTooWide] = useState(false);
  useEffect(() => {
    viewportCallback.current = onViewport;
  }, [onViewport]);

  useEffect(() => {
    const first = initial.pins[0];
    if (!container.current || !first) return;

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: container.current,
        style: LOCATION_BASEMAP,
        center: first.point,
        zoom: 14,
        pixelRatio: 1,
        maxTileCacheSize: 24,
        cooperativeGestures: true,
        dragRotate: false,
        touchPitch: false,
        attributionControl: { compact: true },
      });
    } catch {
      setMapState('unavailable');
      return;
    }
    mountedMap.current = map;
    map.touchZoomRotate.disableRotation();
    map.getCanvas().setAttribute('aria-label', 'Salon map. Arrow keys pan. Plus and minus zoom.');
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    const bounds = new LngLatBounds();
    for (const { point } of initial.pins) bounds.extend(point);
    if (initial.userPoint) bounds.extend([initial.userPoint.lng, initial.userPoint.lat]);
    map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 0 });

    let movementTimer: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    let loaded = false;
    const deadline = setTimeout(fail, 8000);
    function dispose() {
      if (closed) return;
      closed = true;
      clearTimeout(deadline);
      clearTimeout(movementTimer);
      map.remove();
      mountedMap.current = null;
    }
    function fail() {
      setMapState('unavailable');
      dispose();
    }
    map.once('load', () => {
      loaded = true;
      clearTimeout(deadline);
      setMapState(map);
    });
    map.on('movestart', () => clearTimeout(movementTimer));
    map.on('moveend', (event) => {
      if (!loaded || !event.originalEvent || !viewportCallback.current) return;
      movementTimer = setTimeout(() => {
        const bounds = map.getBounds();
        const west = Math.max(-180, bounds.getWest());
        const east = Math.min(180, bounds.getEast());
        const south = bounds.getSouth();
        const north = bounds.getNorth();
        if (west >= east || south >= north || east - west > 2 || north - south > 2) {
          setZoomTooWide(true);
          return;
        }
        setZoomTooWide(false);
        viewportCallback.current?.({ west, south, east, north });
      }, 400);
    });
    map.on('webglcontextlost', fail);
    map.on('error', () => {
      if (!loaded) fail();
    });
    return dispose;
  }, [initial]);

  useEffect(() => {
    if (!readyMap || readyMap !== mountedMap.current) return;
    const markers = pins.map(({ branch, point }, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', `Show ${branch.branchName} on the map`);
      button.className =
        'flex size-11 items-center justify-center rounded-pill border-2 border-surface bg-primary text-sm font-semibold text-primary-foreground shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2';
      button.textContent = String(index + 1);
      button.addEventListener('click', () => setSelectedId(branch.branchId));
      return new Marker({ element: button }).setLngLat(point).addTo(readyMap);
    });
    return () => {
      for (const marker of markers) marker.remove();
    };
  }, [pins, readyMap]);

  useEffect(() => {
    if (!readyMap || readyMap !== mountedMap.current || !userPoint) return;
    const marker = document.createElement('div');
    marker.setAttribute('role', 'img');
    marker.setAttribute('aria-label', 'Your current location');
    marker.className =
      'size-4 rounded-full border-2 border-surface bg-primary shadow-sm ring-4 ring-primary/25';
    const point: MapPoint = [userPoint.lng, userPoint.lat];
    const locationMarker = new Marker({ element: marker }).setLngLat(point).addTo(readyMap);
    if (recenterOnFix.current) {
      recenterOnFix.current = false;
      readyMap.jumpTo({ center: point, zoom: 15 });
    }
    return () => {
      locationMarker.remove();
    };
  }, [readyMap, userPoint]);

  if (!initial.pins.length || mapState === 'unavailable') {
    return (
      <div className="space-y-3 rounded-card border border-border bg-surface p-4">
        <p role="status" className="text-sm text-primary">
          {initial.pins.length
            ? 'The map couldn’t load.'
            : 'These locations don’t have map pins yet.'}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          Show list
        </Button>
      </div>
    );
  }

  return (
    <section aria-label="Map of search results" className="min-w-0 space-y-2">
      <p role="status" className="text-sm text-muted-foreground">
        {zoomTooWide
          ? 'Zoom in to update results for this area.'
          : searching
            ? 'Looking for salons in this area…'
            : items.length
              ? `${pins.length} of ${items.length} locations on this page have map pins.`
              : 'No salons found in this area.'}
      </p>
      <div className="relative overflow-hidden rounded-card border border-border bg-surface-faded">
        <div ref={container} className="h-[clamp(20rem,55dvh,35rem)] w-full" />
        {readyMap && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="absolute left-2 top-2 size-11 bg-surface"
            aria-label={userPoint ? 'Recenter on my location' : 'Locate me on the map'}
            disabled={locating}
            onClick={recenter}
          >
            <LocateFixed className="size-4" aria-hidden="true" />
          </Button>
        )}
        {mapState === null && (
          <p
            role="status"
            className="absolute left-2 top-2 rounded-input bg-surface px-3 py-2 text-sm text-primary"
          >
            Loading map…
          </p>
        )}
        {selected && (
          <div
            className="absolute inset-x-2 bottom-8 space-y-1 rounded-card border border-border bg-surface p-3 shadow-sm"
            aria-live="polite"
          >
            <p className="font-semibold text-primary">{selected.businessName}</p>
            <p className="text-sm text-primary">{selected.branchName}</p>
            <p className="text-sm text-muted-foreground">
              {[selected.addressLine1, selected.city].filter(Boolean).join(', ')}
            </p>
            <Button asChild size="sm" variant="outline">
              <Link href={`/a/${selected.businessSlug}?branchId=${selected.branchId}`}>
                View branch
              </Link>
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
