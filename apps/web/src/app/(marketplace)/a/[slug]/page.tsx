'use client';

import { Button } from '@salon/ui';
import { MapPin, Scissors } from 'lucide-react';
import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { useSession } from '@/features/auth/session';
import { usePublicSalon } from '@/features/marketplace/api';
import { type BookingDraft, takeBookingDraft } from '@/features/marketplace/booking-handoff';
import { BookingFunnelSheet } from '@/features/marketplace/components/booking-funnel-sheet';
import { SalonHeader } from '@/features/marketplace/components/salon-header';
import { SalonOpeningHours } from '@/features/marketplace/components/salon-opening-hours';
import { SalonServiceMenu } from '@/features/marketplace/components/salon-service-menu';
import type { MarketplaceService } from '@/features/marketplace/types';

export default function PublicSalonProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ branchId?: string | string[]; resume?: string | string[] }>;
}) {
  const resolvedParams = use(params);
  const slug = resolvedParams.slug;
  const { branchId, resume } = use(searchParams);

  const { data: salon, isLoading, isError } = usePublicSalon(slug);
  const [selectedServiceForBooking, setSelectedServiceForBooking] =
    useState<MarketplaceService | null>(null);

  const { status, user } = useSession();
  const userId = user?.id;
  const [restored, setRestored] = useState<{ path: string; userId: string; draft: BookingDraft }>();
  const resumePath =
    typeof resume === 'string' && typeof branchId === 'string'
      ? `/a/${slug}?branchId=${branchId}&resume=${resume}`
      : undefined;
  const draft =
    status === 'authenticated' &&
    restored &&
    restored.path === resumePath &&
    restored.userId === userId
      ? restored.draft
      : undefined;

  useEffect(() => {
    if (status !== 'authenticated' || !resumePath || !userId) return;
    const draft = takeBookingDraft(resumePath);
    if (draft) setRestored({ path: resumePath, userId, draft });
  }, [status, resumePath, userId]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 space-y-6 animate-pulse">
        <div className="h-10 w-32 bg-surface-faded rounded-btn" />
        <div className="h-64 bg-surface-faded rounded-card w-full" />
        <div className="h-8 bg-surface-faded rounded-btn w-1/3" />
        <div className="h-48 bg-surface-faded rounded-card w-full" />
      </div>
    );
  }

  const primaryBranch = branchId
    ? salon?.branches.find((branch) => branch.id === branchId)
    : salon?.branches[0];
  const branchUnavailable = Boolean(salon && branchId && !primaryBranch);

  if (isError || !salon || branchUnavailable) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-faded text-primary mx-auto">
          <Scissors className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-primary">
          {branchUnavailable ? 'Location unavailable' : 'Salon not found'}
        </h2>
        <p className="text-xs text-muted-foreground">
          {branchUnavailable
            ? 'This branch is no longer available. Return to search to find another location.'
            : 'This salon is no longer available on the marketplace.'}
        </p>
        <Button asChild size="sm" className="rounded-btn text-xs font-semibold">
          <Link href="/">Browse All Salons</Link>
        </Button>
      </div>
    );
  }

  const services = salon.services ?? [];
  const staff = salon.staff ?? [];

  return (
    <div className="min-h-screen bg-gray-50 pb-28">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-8">
        {/* Salon Header with Gallery & Social Badges */}
        <SalonHeader salon={salon} primaryBranch={primaryBranch} />

        {/* Content Layout: 2 Columns on Desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Main Column: Services Menu & About */}
          <div className="lg:col-span-8 space-y-8">
            {/* Services List with "Book" Action */}
            <SalonServiceMenu
              services={services}
              onBookService={(srv) => {
                setSelectedServiceForBooking(srv);
              }}
            />

            {/* Team / Specialists */}
            {staff.length > 0 && (
              <div className="space-y-3 pt-2">
                <h3 className="text-base font-bold text-primary">Team Specialists</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {staff.map((member) => (
                    <div
                      key={member.id}
                      className="rounded-card border border-border bg-surface p-3 text-center space-y-1 shadow-sm"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-faded text-primary font-bold mx-auto text-xs">
                        {member.displayName.charAt(0)}
                      </div>
                      <p className="text-xs font-bold text-primary truncate">
                        {member.displayName}
                      </p>
                      <p className="text-2xs text-muted-foreground truncate">
                        {member.jobTitle || 'Specialist'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* About / Bio */}
            {salon.description && (
              <div className="space-y-2 pt-2">
                <h3 className="text-base font-bold text-primary">About {salon.name}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{salon.description}</p>
              </div>
            )}
          </div>

          {/* Right Column: Opening Hours & Location Info */}
          <div className="lg:col-span-4 space-y-6">
            <SalonOpeningHours hours={primaryBranch?.openingHours} />

            {/* Branch Details Card */}
            {primaryBranch && (
              <div className="rounded-card border border-border bg-surface p-4 shadow-sm space-y-3 text-xs">
                <h4 className="font-bold text-primary">Location</h4>
                <div className="flex items-start gap-2 text-muted-foreground">
                  <MapPin className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                  <div>
                    <p className="font-semibold text-primary">{primaryBranch.name}</p>
                    <p>{primaryBranch.addressLine1}</p>
                    <p>
                      {primaryBranch.city}, {primaryBranch.countryCode}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Bottom Sticky Bar on Mobile (Matching Fresha Mobile Experience) */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur-xs p-4 shadow-lg pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-primary block">{salon.name}</span>
            <span className="text-2xs text-muted-foreground">
              {services[0] ? `From ${services[0].defaultPrice}` : 'Online appointments'}
            </span>
          </div>

          <Button
            size="lg"
            onClick={() => {
              if (services[0]) setSelectedServiceForBooking(services[0]);
            }}
            className="rounded-btn bg-primary text-primary-foreground hover:bg-gray-800 font-bold px-6 h-11 text-xs shadow-sm cursor-pointer"
          >
            Book Now
          </Button>
        </div>
      </div>

      {/* 4-Step Interactive Booking Funnel Sheet */}
      {(selectedServiceForBooking || draft) && (
        <BookingFunnelSheet
          key={draft ? resumePath : primaryBranch?.id}
          isOpen
          onClose={() => {
            setSelectedServiceForBooking(null);
            setRestored(undefined);
          }}
          draft={draft}
          salon={salon}
          primaryBranch={primaryBranch}
          initialService={selectedServiceForBooking}
        />
      )}
    </div>
  );
}
