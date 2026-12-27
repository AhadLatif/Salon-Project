'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import { Button } from '@salon/ui';
import { LocateFixed, Minus, Plus } from 'lucide-react';
import { type LngLat, Map as MapLibreMap, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { LOCATION_BASEMAP } from '@/lib/location-map';
import type { BranchPoint } from './branch-pin-picker';

const ENTRANCE_ZOOM = 16;

export function BranchPinMap({
  initialPoint,
  point,
  onSelect,
  onReady,
}: {
  initialPoint: BranchPoint;
  point: BranchPoint;
  onSelect: (point: BranchPoint) => void;
  onReady: (ready: boolean) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  // Keep the map instance tied to the picker session, while accepting the latest callback.
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  const { latitude, longitude } = initialPoint;

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: element,
        style: LOCATION_BASEMAP,
        center: [longitude, latitude],
        zoom: ENTRANCE_ZOOM,
        attributionControl: { compact: false },
        pixelRatio: 1,
        maxTileCacheSize: 24,
        dragRotate: false,
        cooperativeGestures: true,
        touchPitch: false,
        pitchWithRotate: false,
        renderWorldCopies: false,
        fadeDuration: 0,
      });
    } catch {
      setStatus('unavailable');
      return;
    }

    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map
      .getCanvas()
      .setAttribute('aria-label', 'Branch entrance map. Arrow keys pan. Plus and minus zoom.');
    const marker = new Marker({ draggable: true, color: 'var(--color-danger)', scale: 1.15 });
    markerRef.current = marker;

    function select(location: LngLat) {
      const wrapped = location.wrap();
      onSelectRef.current({ latitude: wrapped.lat, longitude: wrapped.lng });
    }

    const deadline = setTimeout(() => setStatus('unavailable'), 8_000);
    map.once('load', () => {
      clearTimeout(deadline);
      setStatus('ready');
      onReady(true);
    });
    map.on('webglcontextlost', () => {
      setStatus('unavailable');
      onReady(false);
    });
    map.on('error', () => {
      setStatus((current) => (current === 'ready' ? current : 'unavailable'));
    });
    marker.on('dragend', () => select(marker.getLngLat()));

    return () => {
      clearTimeout(deadline);
      onReady(false);
      marker.remove();
      map.remove();
      markerRef.current = null;
      mapRef.current = null;
    };
  }, [latitude, longitude, onReady]);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    marker.setLngLat([point.longitude, point.latitude]).addTo(map);
  }, [point]);

  function pickCenter() {
    const center = mapRef.current?.getCenter().wrap();
    if (center) onSelect({ latitude: center.lat, longitude: center.lng });
  }

  function returnToPin() {
    mapRef.current?.jumpTo({
      center: [point.longitude, point.latitude],
      zoom: ENTRANCE_ZOOM,
    });
  }

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-card border border-border bg-surface-faded">
        <div ref={container} className="h-[clamp(18rem,52dvh,32rem)] w-full" />
        {status === 'ready' && (
          <div className="absolute right-2 top-2 flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11 bg-surface"
              aria-label="Zoom in"
              onClick={() => mapRef.current?.zoomIn({ duration: 0 })}
            >
              <Plus aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11 bg-surface"
              aria-label="Zoom out"
              onClick={() => mapRef.current?.zoomOut({ duration: 0 })}
            >
              <Minus aria-hidden="true" />
            </Button>
          </div>
        )}
        {status !== 'ready' && (
          <p
            role="status"
            className="absolute inset-x-2 top-2 rounded-input bg-surface px-3 py-2 text-sm text-primary shadow-sm"
          >
            {status === 'loading'
              ? 'Loading map…'
              : 'The map is taking longer than expected. You can still continue with the street address.'}
          </p>
        )}
      </div>
      {status === 'ready' && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button type="button" variant="outline" onClick={returnToPin}>
            <LocateFixed aria-hidden="true" />
            Return to pin
          </Button>
          <Button type="button" variant="ghost" onClick={pickCenter}>
            Move pin to map center
          </Button>
        </div>
      )}
    </div>
  );
}
