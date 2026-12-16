'use client';

import { Button } from '@salon/ui';
import { addDays, addMonths } from 'date-fns';
import { AlertCircle, Loader2, RefreshCw, Store } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { appointmentAccess } from '@/features/appointments/access';
import { CalendarHeader } from '@/features/appointments/components/calendar-header';
import { CalendarMobileDateRail } from '@/features/appointments/components/calendar-mobile-date-rail';
import { CalendarOverlays } from '@/features/appointments/components/calendar-overlays';
import { CalendarDayView } from '@/features/appointments/components/calendar-time-grid';
import {
  useAppointments,
  useCalendarServices,
  useCalendarStaff,
} from '@/features/appointments/hooks';
import type { Appointment, CalendarFilters, CalendarViewMode } from '@/features/appointments/types';
import { useSession } from '@/features/auth/session';
import { useActiveBusiness } from '@/features/business/context';
import { useCapability } from '@/features/rbac';

const Calendar3DayView = dynamic(
  () =>
    import('@/features/appointments/components/calendar-3day-view').then(
      (module) => module.Calendar3DayView,
    ),
  { loading: CalendarLoading },
);
const CalendarWeekView = dynamic(
  () =>
    import('@/features/appointments/components/calendar-week-view').then(
      (module) => module.CalendarWeekView,
    ),
  { loading: CalendarLoading },
);
const CalendarMonthView = dynamic(
  () =>
    import('@/features/appointments/components/calendar-month-view').then(
      (module) => module.CalendarMonthView,
    ),
  { loading: CalendarLoading },
);

const emptyAppointments: Appointment[] = [];

export function CalendarView() {
  const { activeBusiness } = useActiveBusiness();
  return <BusinessCalendar key={activeBusiness?.id} />;
}

function BusinessCalendar() {
  const calendarRef = useRef<HTMLDivElement>(null);
  const quickActionsOpener = useRef<HTMLElement | null>(null);
  const bookingOpener = useRef<HTMLElement | null>(null);
  const [filters, setFilters] = useState<CalendarFilters>({
    selectedDate: new Date(),
  });
  const [viewMode, setViewMode] = useState<CalendarViewMode>('day');
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[] | undefined>(undefined);

  // Mobile navigation sheets
  const [isViewsSheetOpen, setIsViewsSheetOpen] = useState(false);
  const [isTeamSheetOpen, setIsTeamSheetOpen] = useState(false);

  // Quick actions popover state
  const [quickActions, setQuickActions] = useState<{
    open: boolean;
    date: Date | null;
    staffId?: string;
    position?: { x: number; y: number } | null;
  }>({
    open: false,
    date: null,
    staffId: undefined,
    position: null,
  });

  // Modal / Drawer state
  const [bookingDraft, setBookingDraft] = useState<{
    branchId: string;
    date: Date;
    staffId?: string;
    isOpen: boolean;
  } | null>(null);
  const [draftSlot, setSelectedSlot] = useState<{
    staffMemberId?: string;
    startTime: Date;
    durationMinutes?: number;
  } | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);

  // User session & Business context
  const { partnerSession } = useSession();
  const {
    activeBranch,
    branches,
    isBranchesLoading,
    isBranchesError,
    isBranchesFetching,
    refetchBranches,
  } = useActiveBusiness();
  const isDraftInActiveBranch = bookingDraft?.branchId === activeBranch?.id;
  const selectedSlot = !bookingDraft || isDraftInActiveBranch ? draftSlot : null;
  const userFullName = partnerSession?.user?.fullName || 'Partner';

  const { allowed: canViewAllStaff } = useCapability(appointmentAccess.viewAllStaffCalendars);
  const { allowed: canCreateBooking } = useCapability(appointmentAccess.createBooking);

  // Queries
  const staffQuery = useCalendarStaff();
  const servicesQuery = useCalendarServices();
  const staffMembers = staffQuery.data ?? [];
  const services = servicesQuery.data ?? [];

  // Identify logged in staff member
  const currentUserStaff = useMemo(() => {
    if (!partnerSession?.user) return undefined;
    return (
      staffMembers.find(
        (s) =>
          (s.email && s.email.toLowerCase() === partnerSession.user?.email?.toLowerCase()) ||
          (s.displayName &&
            s.displayName.toLowerCase() === partnerSession.user?.fullName?.toLowerCase()),
      ) || staffMembers[0]
    );
  }, [staffMembers, partnerSession?.user]);

  // If user lacks permission to view all staff calendars (e.g. Basic role), lock to own column.
  // Never fabricate a synthetic staff member using `partnerSession.user.id` (`users.id`), as
  // booking endpoints strictly require `staff_members.id`.
  const effectiveStaffMembers = useMemo(() => {
    if (canViewAllStaff) {
      return staffMembers;
    }
    if (currentUserStaff) {
      return [currentUserStaff];
    }
    return staffMembers;
  }, [canViewAllStaff, staffMembers, currentUserStaff]);

  // Synchronize staff filter for restricted staff members
  useEffect(() => {
    if (!canViewAllStaff && currentUserStaff?.id && filters.staffMemberId !== currentUserStaff.id) {
      setFilters((prev) => ({ ...prev, staffMemberId: currentUserStaff.id }));
    }
  }, [canViewAllStaff, currentUserStaff?.id, filters.staffMemberId]);

  const effectiveFilters = useMemo<CalendarFilters>(
    () => ({
      ...filters,
      branchId: activeBranch?.id,
    }),
    [filters, activeBranch?.id],
  );

  const {
    data: appointmentsData,
    isLoading: isLoadingAppointments,
    isError,
    isFetching: isFetchingAppointments,
    refetch,
  } = useAppointments(effectiveFilters, viewMode);

  const appointments = appointmentsData?.appointments ?? emptyAppointments;
  const calendarError = isBranchesError
    ? { label: 'locations', isFetching: isBranchesFetching, retry: refetchBranches }
    : staffQuery.isError
      ? { label: 'team members', isFetching: staffQuery.isFetching, retry: staffQuery.refetch }
      : isError
        ? { label: 'appointments', isFetching: isFetchingAppointments, retry: refetch }
        : null;
  const canOpenBooking = Boolean(
    activeBranch && !calendarError && staffQuery.isSuccess && servicesQuery.isSuccess,
  );

  const handleFilterChange = (updates: Partial<CalendarFilters>) => {
    setFilters((prev) => ({ ...prev, ...updates }));
  };

  // Date Navigation (Prev / Next) used for buttons & swipe gestures
  const handlePrev = () => {
    const cur = filters.selectedDate;
    const step = viewMode === 'day' ? -1 : viewMode === '3day' ? -3 : viewMode === 'week' ? -7 : 0;
    handleFilterChange({ selectedDate: step ? addDays(cur, step) : addMonths(cur, -1) });
  };

  const handleNext = () => {
    const cur = filters.selectedDate;
    const step = viewMode === 'day' ? 1 : viewMode === '3day' ? 3 : viewMode === 'week' ? 7 : 0;
    handleFilterChange({ selectedDate: step ? addDays(cur, step) : addMonths(cur, 1) });
  };

  // Slot / Cell click handler opens Quick Actions Popover
  const handleSlotClick = (
    staffMemberId: string | undefined,
    startTime: Date,
    position?: { x: number; y: number },
  ) => {
    if (!canCreateBooking || !canOpenBooking) return;
    quickActionsOpener.current = focusedCalendarControl();
    if (!bookingDraft) setSelectedSlot({ staffMemberId, startTime, durationMinutes: 30 });
    setQuickActions({
      open: true,
      date: startTime,
      staffId: staffMemberId,
      position: position || null,
    });
  };

  const handleMonthCellClick = (date: Date, position?: { x: number; y: number }) => {
    quickActionsOpener.current = focusedCalendarControl();
    setQuickActions({
      open: true,
      date,
      staffId: undefined,
      position: position || null,
    });
  };

  const openBooking = (date: Date, staffId?: string, opener = focusedCalendarControl()) => {
    if (!canCreateBooking || !canOpenBooking || !activeBranch) return;
    if (bookingDraft) {
      if (!isDraftInActiveBranch) {
        toast.info('Switch back to the draft’s location to resume it, or discard the draft.');
        return;
      }
      bookingOpener.current = opener;
      setBookingDraft({ ...bookingDraft, isOpen: true });
      return;
    }
    setSelectedSlot({ staffMemberId: staffId, startTime: date, durationMinutes: 30 });
    bookingOpener.current = opener;
    setBookingDraft({ branchId: activeBranch.id, date, staffId, isOpen: true });
  };

  const restoreFocus = (opener: HTMLElement | null) => {
    const target =
      opener?.isConnected && opener.getClientRects().length ? opener : calendarRef.current;
    target?.focus({ preventScroll: true });
  };

  const closeQuickActions = (restore = true) => {
    setQuickActions({ open: false, date: null });
    const opener = quickActionsOpener.current;
    if (restore) requestAnimationFrame(() => restoreFocus(opener));
  };

  // Quick Action: Switch view (e.g. Day view from Month view)
  const handleSwitchViewFromQuickAction = (mode: CalendarViewMode, date: Date) => {
    setQuickActions({ open: false, date: null, staffId: undefined, position: null });
    setViewMode(mode);
    setFilters((prev) => ({ ...prev, selectedDate: date }));
    restoreFocus(null);
  };

  const closeBooking = () => {
    setBookingDraft(null);
    setSelectedSlot(null);
  };

  return (
    <div
      ref={calendarRef}
      tabIndex={-1}
      className="flex flex-col flex-1 w-full h-full bg-surface overflow-hidden relative select-none animate-step-enter"
    >
      <Suspense fallback={null}>
        <CalendarQuickAddIntent
          branchId={activeBranch?.id}
          failed={Boolean(calendarError || servicesQuery.isError)}
          ready={canCreateBooking && canOpenBooking}
          onOpen={() => openBooking(filters.selectedDate)}
        />
      </Suspense>
      {/* 1. Unified Responsive Header (Desktop & Mobile) */}
      <CalendarHeader
        filters={effectiveFilters}
        viewMode={viewMode}
        onFilterChange={handleFilterChange}
        onViewModeChange={setViewMode}
        onNewAppointment={() => openBooking(filters.selectedDate)}
        bookingDisabled={!canOpenBooking}
        staffMembers={effectiveStaffMembers}
        selectedStaffIds={selectedStaffIds}
        onSelectStaffIds={setSelectedStaffIds}
        onOpenViewsSheet={() => setIsViewsSheetOpen(true)}
        userFullName={userFullName}
        truncatedInfo={
          appointmentsData?.isTruncated
            ? { shown: appointments.length, total: appointmentsData.total }
            : null
        }
      />

      {/* 2. Mobile Horizontal Date Strip */}
      <CalendarMobileDateRail
        selectedDate={filters.selectedDate}
        viewMode={viewMode}
        onSelectDate={(d) => handleFilterChange({ selectedDate: d })}
      />

      {/* 3. Main Calendar Content Area */}
      {calendarError ? (
        <CalendarLoadError
          label={calendarError.label}
          isFetching={calendarError.isFetching}
          retry={calendarError.retry}
        />
      ) : !isBranchesLoading && branches.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center bg-surface">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-faded text-muted-foreground mb-3">
            <Store className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-primary">No branches found</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            This salon does not have any active branch locations set up yet.
          </p>
        </div>
      ) : isBranchesLoading ||
        staffQuery.isLoading ||
        !activeBranch?.id ||
        (isLoadingAppointments && !appointmentsData) ? (
        <CalendarLoading />
      ) : (
        <div className="flex-1 w-full h-full flex flex-row overflow-hidden relative">
          {/* Calendar Views Area */}
          <div className="flex-1 h-full min-w-0 overflow-hidden flex flex-col relative">
            {servicesQuery.isLoading && canCreateBooking && (
              <p
                role="status"
                className="shrink-0 border-b border-border p-3 text-xs text-muted-foreground"
              >
                Loading booking services…
              </p>
            )}
            {servicesQuery.isError && canCreateBooking && (
              <CalendarLoadError
                label="booking services"
                isFetching={servicesQuery.isFetching}
                retry={servicesQuery.refetch}
              />
            )}
            {viewMode === 'day' && (
              <CalendarDayView
                selectedDate={filters.selectedDate}
                staffMembers={effectiveStaffMembers}
                appointments={appointments}
                selectedStaffIds={selectedStaffIds}
                onAppointmentClick={setSelectedAppointment}
                onSlotClick={handleSlotClick}
                selectedSlot={selectedSlot}
                onSwipeLeft={handleNext}
                onSwipeRight={handlePrev}
              />
            )}

            {viewMode === '3day' && (
              <Calendar3DayView
                selectedDate={filters.selectedDate}
                staffMembers={effectiveStaffMembers}
                appointments={appointments}
                selectedStaffIds={selectedStaffIds}
                onSelectStaffIds={setSelectedStaffIds}
                onAppointmentClick={setSelectedAppointment}
                onSlotClick={handleSlotClick}
                selectedSlot={selectedSlot}
                onSwipeLeft={handleNext}
                onSwipeRight={handlePrev}
              />
            )}

            {viewMode === 'week' && (
              <CalendarWeekView
                selectedDate={filters.selectedDate}
                staffMembers={effectiveStaffMembers}
                appointments={appointments}
                selectedStaffIds={selectedStaffIds}
                onSelectStaffIds={setSelectedStaffIds}
                onAppointmentClick={setSelectedAppointment}
                onSlotClick={handleSlotClick}
                selectedSlot={selectedSlot}
                onSwipeLeft={handleNext}
                onSwipeRight={handlePrev}
              />
            )}

            {viewMode === 'month' && (
              <CalendarMonthView
                selectedDate={filters.selectedDate}
                appointments={appointments}
                onCellClick={handleMonthCellClick}
                onAppointmentClick={setSelectedAppointment}
                onSwipeLeft={handleNext}
                onSwipeRight={handlePrev}
              />
            )}
          </div>
        </div>
      )}

      {/* 4. Overlays & Sheets (Fabs, Views sheet, Team sheet, Quick actions, Mobile booking, Details drawer) */}
      <CalendarOverlays
        onRefresh={() => void (calendarError?.retry ?? refetch)()}
        isRefreshing={calendarError?.isFetching ?? isFetchingAppointments}
        isViewsSheetOpen={isViewsSheetOpen}
        setIsViewsSheetOpen={setIsViewsSheetOpen}
        isTeamSheetOpen={isTeamSheetOpen}
        setIsTeamSheetOpen={setIsTeamSheetOpen}
        viewMode={viewMode}
        setViewMode={setViewMode}
        effectiveStaffMembers={effectiveStaffMembers}
        selectedStaffIds={selectedStaffIds}
        onSelectStaffIds={setSelectedStaffIds}
        quickActions={quickActions}
        onCloseQuickActions={closeQuickActions}
        onAddAppointmentFromQuickAction={(date, staffId) =>
          openBooking(date, staffId, quickActionsOpener.current)
        }
        onSwitchViewFromQuickAction={handleSwitchViewFromQuickAction}
        bookingDraft={canCreateBooking ? bookingDraft : null}
        bookingDisabled={!canOpenBooking}
        onBookingVisibilityChange={(isOpen) => {
          if (bookingDraft) setBookingDraft({ ...bookingDraft, isOpen });
        }}
        onRestoreBookingFocus={() => restoreFocus(bookingOpener.current)}
        onCloseBooking={closeBooking}
        setSelectedSlot={setSelectedSlot}
        branches={branches}
        services={services}
        activeBranchId={activeBranch?.id}
        appointments={appointments}
        selectedAppointment={selectedAppointment}
        setSelectedAppointment={setSelectedAppointment}
        activeBranchName={activeBranch?.name}
      />
    </div>
  );
}

function CalendarQuickAddIntent({
  branchId,
  failed,
  ready,
  onOpen,
}: {
  branchId?: string;
  failed: boolean;
  ready: boolean;
  onOpen: () => void;
}) {
  const search = useSearchParams();
  const router = useRouter();
  const consumed = useRef(false);
  const waited = useRef(false);
  const requested = search.get('action') === 'new';
  const requestedBranch = search.get('bookingLocation');
  const changedLocation = Boolean(branchId && requestedBranch && requestedBranch !== branchId);

  const dismiss = useCallback(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('action') !== 'new') return false;
    consumed.current = true;
    url.searchParams.delete('action');
    url.searchParams.delete('bookingLocation');
    router.replace(url.pathname + url.search + url.hash, { scroll: false });
    return true;
  }, [router]);

  useEffect(() => {
    if (!requested) {
      consumed.current = false;
      waited.current = false;
      return;
    }
    if (consumed.current) return;
    if (changedLocation) {
      dismiss();
      return;
    }
    if (!ready) {
      waited.current = true;
      return;
    }
    // Once loading has delayed the action, only an explicit Continue can open the drawer.
    if (!waited.current && dismiss()) onOpen();
  }, [requested, changedLocation, ready, dismiss, onOpen]);

  if (!requested || changedLocation) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface px-3 py-2">
      <p className="min-w-0 flex-1 text-sm text-muted-foreground" role="status">
        {ready
          ? 'Ready to start a new appointment.'
          : failed
            ? 'Booking is unavailable. Check the calendar for details.'
            : 'Loading booking options…'}
      </p>
      {ready && (
        <Button
          size="sm"
          onClick={() => {
            if (dismiss()) onOpen();
          }}
        >
          Continue booking
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={dismiss}>
        Cancel
      </Button>
    </div>
  );
}

function CalendarLoading() {
  return (
    <div
      role="status"
      className="flex flex-1 flex-col items-center justify-center gap-2.5 bg-surface p-8"
    >
      <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
      <span className="text-xs font-semibold text-muted-foreground">Loading calendar…</span>
    </div>
  );
}

function focusedCalendarControl() {
  const active = document.activeElement;
  return active instanceof HTMLElement && active !== document.body ? active : null;
}

function CalendarLoadError({
  label,
  isFetching,
  retry,
}: {
  label: string;
  isFetching: boolean;
  retry: () => Promise<unknown>;
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-center gap-3 border-b border-border p-4 text-center">
      <p role="alert" className="flex items-center gap-2 text-sm font-semibold text-danger">
        <AlertCircle className="h-4 w-4" aria-hidden="true" />
        Couldn’t load {label}.
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isFetching}
        onClick={() => void retry()}
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        {isFetching ? 'Retrying…' : 'Try again'}
      </Button>
    </div>
  );
}
