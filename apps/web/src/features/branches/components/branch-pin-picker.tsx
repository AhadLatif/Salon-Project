'use client';

import { Button } from '@salon/ui';
import { MapPin } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useId, useState } from 'react';

export interface BranchPoint {
  latitude: number;
  longitude: number;
}

export function readBranchPoint(latitude: string, longitude: string): BranchPoint | null {
  if (!latitude.trim() || !longitude.trim()) return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null;
  }
  return { latitude: lat, longitude: lng };
}

const BranchPinMap = dynamic(
  () =>
    import('./branch-pin-map')
      .then((module) => module.BranchPinMap)
      .catch(() => () => (
        <p role="status" className="rounded-card bg-surface-faded p-4 text-sm text-primary">
          The map could not open. You can still continue with the street address.
        </p>
      )),
  {
    ssr: false,
    loading: () => (
      <div
        className="grid h-[clamp(18rem,52dvh,32rem)] place-items-center rounded-card bg-surface-faded text-sm text-muted-foreground"
        role="status"
      >
        Opening the map…
      </div>
    ),
  },
);

export function BranchPinPicker({
  address,
  initialPoint,
  confirmedPoint,
  onConfirm,
  showOnSelection,
  canConfirm,
  enabled,
}: {
  address: string;
  initialPoint: BranchPoint;
  confirmedPoint: BranchPoint | null;
  onConfirm: (point: BranchPoint) => void;
  showOnSelection: boolean;
  canConfirm: boolean;
  enabled: boolean;
}) {
  const [expanded, setExpanded] = useState(showOnSelection);
  const [selected, setSelected] = useState(confirmedPoint ?? initialPoint);
  const [mapReady, setMapReady] = useState(false);
  const previewId = useId();
  const visible = expanded && enabled;

  function togglePreview() {
    setSelected(confirmedPoint ?? initialPoint);
    setMapReady(false);
    setExpanded(!expanded);
  }

  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0 space-y-0.5">
            <h3 className="text-sm font-semibold text-primary">Branch entrance</h3>
            <p className="break-words text-xs text-muted-foreground">{address}</p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!enabled}
          aria-expanded={visible}
          aria-controls={visible ? previewId : undefined}
          onClick={togglePreview}
        >
          {visible ? 'Hide map' : confirmedPoint ? 'Adjust pin' : 'Show map'}
        </Button>
      </div>
      {visible && (
        <div id={previewId} className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Drag the pin to the entrance. Use two fingers to pan or pinch to zoom on a phone.
          </p>
          <BranchPinMap
            initialPoint={confirmedPoint ?? initialPoint}
            point={selected}
            onSelect={setSelected}
            onReady={setMapReady}
          />
          {!canConfirm && (
            <p className="text-xs text-muted-foreground">
              Enter the street address and city to use this pin.
            </p>
          )}
          <Button
            type="button"
            size="sm"
            disabled={!mapReady || !canConfirm}
            onClick={() => {
              onConfirm(selected);
              setExpanded(false);
            }}
          >
            Use this pin
          </Button>
        </div>
      )}
      {confirmedPoint && (
        <p role="status" className="text-xs text-muted-foreground">
          Entrance selected. Save the branch to apply it.
        </p>
      )}
    </section>
  );
}
