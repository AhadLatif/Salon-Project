'use client';

import { Button } from '@salon/ui';
import { addDays, addMonths } from 'date-fns';
import { AlertCircle, Loader2, RefreshCw, Store } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  appointmentAccess,
  Calendar3DayView,
  CalendarDayView,
  CalendarHeader,
  CalendarMobileDateRail,
  CalendarMonthView,
  CalendarOverlays,
  CalendarWeekView,
  useAppointments,
  useCalendarServices,
  useCalendarStaff,
} from '@/features/appointments';
import type { Appointment, CalendarFilters, CalendarViewMode } from '@/features/appointments/types';
import { useSession } from '@/features/auth/session';
import { useActiveBusiness } from '@/features/business/context';
import { useCapability } from '@/features/rbac';

export function CalendarView() {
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
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [initialSlotDate, setInitialSlotDate] = useState<Date | undefined>(undefined);
  const [initialSlotStaffId, setInitialSlotStaffId] = useState<string | undefined>(undefined);
  const [selectedSlot, setSelectedSlot] = useState<{
    staffMemberId?: string;
    startTime: Date;
    durationMinutes?: number;
  } | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);

  // User session & Business context
  const { partnerSession } = useSession();
  const { activeBranch, branches, isBranchesLoading } = useActiveBusiness();
  const userFullName = partnerSession?.user?.fullName || 'Partner';

  const { allowed: canViewAllStaff } = useCapability(appointmentAccess.viewAllStaffCalendars);
  const { allowed: canCreateBooking } = useCapability(appointmentAccess.createBooking);

  // Queries
  const { data: staffMembers = [] } = useCalendarStaff();
  const { data: services = [] } = useCalendarServices();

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
    error,
    refetch,
  } = useAppointments(effectiveFilters, viewMode);

  const appointments = appointmentsData?.appointments || [];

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
    if (!canCreateBooking) return;
    setSelectedSlot({ staffMemberId, startTime, durationMinutes: 30 });
    setQuickActions({
      open: true,
      date: startTime,
      staffId: staffMemberId,
      position: position || null,
    });
  };

  const handleMonthCellClick = (date: Date, position?: { x: number; y: number }) => {
    setQuickActions({
      open: true,
      date,
      staffId: undefined,
      position: position || null,
    });
  };

  // Quick Action: Add appointment
  const handleAddAppointmentFromQuickAction = (date: Date, staffId?: string) => {
    if (!canCreateBooking) return;
    setQuickActions({ open: false, date: null, staffId: undefined, position: null });
    setInitialSlotDate(date);
    setInitialSlotStaffId(staffId);
    setSelectedSlot({ staffMemberId: staffId, startTime: date, durationMinutes: 30 });
    setIsNewModalOpen(true);
  };

  // Quick Action: Switch view (e.g. Day view from Month view)
  const handleSwitchViewFromQuickAction = (mode: CalendarViewMode, date: Date) => {
    setQuickActions({ open: false, date: null, staffId: undefined, position: null });
    setViewMode(mode);
    setFilters((prev) => ({ ...prev, selectedDate: date }));
  };

  const handleAppointmentClick = (appointment: Appointment) => {
    setSelectedAppointment(appointment);
  };

  const handleOpenNewAppointment = () => {
    if (!canCreateBooking) return;
    setInitialSlotDate(filters.selectedDate);
    setInitialSlotStaffId(undefined);
    setSelectedSlot({ startTime: filters.selectedDate, durationMinutes: 30 });
    setIsNewModalOpen(true);
  };

  return (
    <div className="flex flex-col flex-1 w-full h-full bg-surface overflow-hidden relative select-none animate-step-enter">
      {/* 1. Unified Responsive Header (Desktop & Mobile) */}
      <CalendarHeader
        filters={effectiveFilters}
        viewMode={viewMode}
        onFilterChange={handleFilterChange}
        onViewModeChange={setViewMode}
        onNewAppointment={handleOpenNewAppointment}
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
      {!isBranchesLoading && branches.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center bg-surface">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-faded text-muted-foreground mb-3">
            <Store className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-primary">No branches found</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            This salon does not have any active branch locations set up yet.
          </p>
        </div>
      ) : isError ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center bg-surface">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-danger-subtle text-danger mb-3">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-primary">Failed to load calendar schedule</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            {(error as Error)?.message || 'An error occurred while fetching appointments.'}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="mt-4 rounded-btn text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Try again</span>
          </Button>
        </div>
      ) : isBranchesLoading || !activeBranch?.id || (isLoadingAppointments && !appointmentsData) ? (
        <div className="flex flex-1 items-center justify-center p-8 bg-surface">
          <div className="flex flex-col items-center gap-2.5">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span className="text-xs font-semibold text-muted-foreground">
              Loading calendar schedule...
            </span>
          </div>
        </div>
      ) : (
        <div className="flex-1 w-full h-full flex flex-row overflow-hidden relative">
          {/* Calendar Views Area */}
          <div className="flex-1 h-full min-w-0 overflow-hidden flex flex-col relative">
            {viewMode === 'day' && (
              <CalendarDayView
                selectedDate={filters.selectedDate}
                staffMembers={effectiveStaffMembers}
                appointments={appointments}
                selectedStaffIds={selectedStaffIds}
                onAppointmentClick={handleAppointmentClick}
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
                onAppointmentClick={handleAppointmentClick}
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
                onAppointmentClick={handleAppointmentClick}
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
                onAppointmentClick={handleAppointmentClick}
                onSwipeLeft={handleNext}
                onSwipeRight={handlePrev}
              />
            )}
          </div>
        </div>
      )}

      {/* 4. Overlays & Sheets (Fabs, Views sheet, Team sheet, Quick actions, Mobile booking, Details drawer) */}
      <CalendarOverlays
        onRefresh={() => refetch()}
        isLoadingAppointments={isLoadingAppointments}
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
        onCloseQuickActions={() =>
          setQuickActions({ open: false, date: null, staffId: undefined, position: null })
        }
        onAddAppointmentFromQuickAction={handleAddAppointmentFromQuickAction}
        onSwitchViewFromQuickAction={handleSwitchViewFromQuickAction}
        isNewModalOpen={isNewModalOpen}
        setIsNewModalOpen={setIsNewModalOpen}
        setSelectedSlot={setSelectedSlot}
        branches={branches}
        services={services}
        initialSlotDate={initialSlotDate}
        initialSlotStaffId={initialSlotStaffId}
        filters={effectiveFilters}
        appointments={appointments}
        selectedAppointment={selectedAppointment}
        setSelectedAppointment={setSelectedAppointment}
        activeBranchName={activeBranch?.name}
      />
    </div>
  );
}
