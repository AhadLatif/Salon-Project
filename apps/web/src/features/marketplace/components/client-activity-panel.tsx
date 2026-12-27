'use client';

import { Badge, Button, cn } from '@salon/ui';
import { Calendar, CalendarCheck2, Clock, ExternalLink, MapPin, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useClientAppointments } from '../api';
import type { ClientBookingItem } from '../types';

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending confirmation',
  confirmed: 'Confirmed',
  checked_in: 'Checked in',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No show',
};

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'confirmed':
    case 'completed':
      return 'bg-success/15 text-success border-success/30';
    case 'checked_in':
    case 'in_progress':
      return 'bg-primary text-primary-foreground border-primary';
    case 'cancelled':
    case 'no_show':
      return 'bg-danger-subtle text-danger border-danger/30';
    default:
      return 'bg-surface-faded text-primary border-border';
  }
}

function formatBookingDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatBookingTimeRange(startIso: string, endIso: string): string {
  const opts: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', hour12: true };
  return `${new Date(startIso).toLocaleTimeString('en-US', opts)} – ${new Date(endIso).toLocaleTimeString('en-US', opts)}`;
}

function BookingCard({ booking }: { booking: ClientBookingItem }) {
  const label = STATUS_LABEL[booking.status] ?? booking.status;

  return (
    <div className="rounded-card border border-border bg-surface p-4 sm:p-5 shadow-sm space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          {booking.businessSlug ? (
            <Link
              href={`/a/${booking.businessSlug}`}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
            >
              <span className="truncate">{booking.businessName}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </Link>
          ) : (
            <h3 className="text-sm font-bold text-primary truncate">{booking.businessName}</h3>
          )}
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {booking.branchName}
              {booking.branchCity ? ` · ${booking.branchCity}` : ''}
            </span>
          </p>
        </div>

        <Badge
          variant="outline"
          className={cn(
            'rounded-pill text-2xs font-semibold px-2.5 py-0.5',
            getStatusBadgeClass(booking.status),
          )}
        >
          {label}
        </Badge>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-2 border-t border-border/60 text-xs text-primary">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
          <span>{formatBookingDate(booking.scheduledStartAt)}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
          <span>{formatBookingTimeRange(booking.scheduledStartAt, booking.scheduledEndAt)}</span>
        </span>
      </div>
    </div>
  );
}

export function ClientActivityPanel() {
  const { data: bookings = [], isLoading, isError, refetch } = useClientAppointments();

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-32 rounded-card bg-surface border border-border" />
        <div className="h-32 rounded-card bg-surface border border-border" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-card border border-border bg-surface p-6 text-center space-y-3 shadow-sm">
        <p className="text-sm font-bold text-primary">Could not load your bookings</p>
        <p className="text-xs text-muted-foreground">
          Please check your connection and try refreshing.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          className="rounded-btn text-xs font-semibold gap-1.5 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Retry</span>
        </Button>
      </div>
    );
  }

  const nowMs = Date.now();
  const isPastStatus = (s: string) => s === 'completed' || s === 'cancelled' || s === 'no_show';

  const upcomingBookings = bookings
    .filter((b) => !isPastStatus(b.status) && new Date(b.scheduledEndAt).getTime() >= nowMs)
    .sort(
      (a, b) => new Date(a.scheduledStartAt).getTime() - new Date(b.scheduledStartAt).getTime(),
    );

  const pastBookings = bookings.filter(
    (b) => isPastStatus(b.status) || new Date(b.scheduledEndAt).getTime() < nowMs,
  );

  if (bookings.length === 0) {
    return (
      <div className="rounded-card border border-border bg-surface p-8 text-center space-y-3 shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-faded text-primary">
          <CalendarCheck2 className="h-6 w-6" />
        </div>
        <h2 className="text-base font-bold text-primary">No bookings yet</h2>
        <p className="text-xs text-muted-foreground max-w-sm mx-auto">
          Your upcoming and past salon appointments will appear here once you make a reservation.
        </p>
        <div className="pt-2">
          <Button asChild className="rounded-btn text-xs font-semibold h-10 px-6">
            <Link href="/">Explore salons</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Upcoming / Current Bookings */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-primary">
            Upcoming bookings ({upcomingBookings.length})
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            className="rounded-btn text-2xs font-semibold text-muted-foreground hover:text-primary gap-1 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Refresh</span>
          </Button>
        </div>

        {upcomingBookings.length === 0 ? (
          <div className="rounded-card border border-border bg-surface p-5 text-xs text-muted-foreground">
            No upcoming appointments scheduled.
          </div>
        ) : (
          <div className="space-y-3">
            {upcomingBookings.map((booking) => (
              <BookingCard key={booking.id} booking={booking} />
            ))}
          </div>
        )}
      </section>

      {/* Past Bookings */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-primary">Past bookings ({pastBookings.length})</h2>

        {pastBookings.length === 0 ? (
          <div className="rounded-card border border-border bg-surface p-5 text-xs text-muted-foreground">
            No past appointments yet.
          </div>
        ) : (
          <div className="space-y-3">
            {pastBookings.map((booking) => (
              <BookingCard key={booking.id} booking={booking} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
