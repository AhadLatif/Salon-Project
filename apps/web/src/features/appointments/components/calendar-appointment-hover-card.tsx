'use client';

import { createPortal } from 'react-dom';
import { formatMoney } from '@/lib/money';
import type { Appointment } from '../types';

interface CalendarAppointmentHoverCardProps {
  appointment: Appointment;
  anchorRect: DOMRect;
  timeRangeLabel: string;
  statusLabel: string;
  showPrice: boolean;
}

const VIEWPORT_MARGIN_PX = 8;

/** Parses a validated decimal money string ("12.50") into integer minor units. */
function toMinorUnits(value: string): number {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return 0;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/** Formats integer minor units back to a decimal string using integer math only. */
function fromMinorUnits(minor: number): string {
  return `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, '0')}`;
}

/** Places the floating card beside its anchor, flipping/clamping to stay inside the viewport. */
function placeBesideAnchor(el: HTMLElement | null, anchor: DOMRect): void {
  if (!el) return;
  const width = el.offsetWidth;
  const height = el.offsetHeight;
  let left = anchor.right + VIEWPORT_MARGIN_PX;
  if (left + width > window.innerWidth - VIEWPORT_MARGIN_PX) {
    left = Math.max(VIEWPORT_MARGIN_PX, anchor.left - width - VIEWPORT_MARGIN_PX);
  }
  const maxTop = Math.max(VIEWPORT_MARGIN_PX, window.innerHeight - height - VIEWPORT_MARGIN_PX);
  const top = Math.min(Math.max(VIEWPORT_MARGIN_PX, anchor.top), maxTop);
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
}

/**
 * Design-system hover card for a calendar appointment. Rendered in a portal with fixed
 * positioning so scroll containers and neighbouring columns can never clip it.
 */
export function CalendarAppointmentHoverCard({
  appointment,
  anchorRect,
  timeRangeLabel,
  statusLabel,
  showPrice,
}: CalendarAppointmentHoverCardProps) {
  const services = appointment.segments.map((s) => s.serviceName).filter(Boolean);
  const staffNames = Array.from(new Set(appointment.segments.map((s) => s.staffName)));
  const totalMinor = appointment.segments.reduce(
    (sum, s) => sum + toMinorUnits(s.unitPrice ?? ''),
    0,
  );
  const totalMinutes = appointment.segments.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);

  return createPortal(
    <div
      ref={(el) => placeBesideAnchor(el, anchorRect)}
      role="tooltip"
      className="pointer-events-none fixed z-50 w-64 rounded-card border border-border bg-surface p-3 text-left shadow-md animate-fade-in"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-bold text-primary">
          {appointment.customerName ||
            (appointment.bookingChannel === 'walk_in' ? 'Walk-In' : 'Client booking')}
        </p>
        <span className="shrink-0 rounded-pill border border-border bg-surface-faded px-2 py-0.5 text-3xs font-semibold text-muted-foreground">
          {statusLabel}
        </span>
      </div>
      <p className="mt-1 text-xs font-semibold text-primary">
        {timeRangeLabel}
        {totalMinutes > 0 && (
          <span className="font-normal text-muted-foreground"> · {totalMinutes} min</span>
        )}
      </p>
      <dl className="mt-2 space-y-1 border-t border-border pt-2 text-xs">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Service</dt>
          <dd className="min-w-0 truncate font-medium text-primary">
            {services.join(', ') || '—'}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Team</dt>
          <dd className="min-w-0 truncate font-medium text-primary">
            {staffNames.join(', ') || '—'}
          </dd>
        </div>
        {showPrice && totalMinor > 0 && (
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Total</dt>
            <dd className="font-bold text-primary">{formatMoney(fromMinorUnits(totalMinor))}</dd>
          </div>
        )}
      </dl>
    </div>,
    document.body,
  );
}
