'use client';

import { Button } from '@salon/ui';
import { Calendar as CalendarIcon, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useMemo, useRef, useState } from 'react';
import type {
  Appointment,
  CalendarBranch,
  CalendarService,
  CalendarStaffMember,
  CalendarViewMode,
} from '../types';
import { CalendarMobileFabs } from './calendar-mobile-fabs';
import { CalendarQuickActionsPopover } from './calendar-quick-actions-popover';
import { CalendarTeamSheet } from './calendar-team-sheet';
import { CalendarViewsSheet } from './calendar-views-sheet';

const BookingSlideOver = dynamic(
  () => import('./booking-slide-over/booking-slide-over').then((module) => module.BookingSlideOver),
  { loading: PanelLoading },
);
const AppointmentDetailsDrawer = dynamic(
  () => import('./appointment-details-drawer').then((module) => module.AppointmentDetailsDrawer),
  { loading: PanelLoading },
);
const CustomerDetailDrawer = dynamic(
  () =>
    import('@/features/customers/components/customer-detail-drawer').then(
      (module) => module.CustomerDetailDrawer,
    ),
  { loading: PanelLoading },
);

function PanelLoading() {
  return (
    <p
      role="status"
      className="fixed bottom-20 right-4 z-40 rounded-card border border-border bg-surface px-4 py-3 text-sm text-primary shadow-md"
    >
      Loading calendar panel…
    </p>
  );
}

export interface CalendarOverlaysProps {
  onRefresh: () => void;
  isRefreshing: boolean;
  isViewsSheetOpen: boolean;
  setIsViewsSheetOpen: (open: boolean) => void;
  isTeamSheetOpen: boolean;
  setIsTeamSheetOpen: (open: boolean) => void;
  viewMode: CalendarViewMode;
  setViewMode: (mode: CalendarViewMode) => void;
  effectiveStaffMembers: CalendarStaffMember[];
  selectedStaffIds?: string[];
  onSelectStaffIds: (ids: string[] | undefined) => void;
  quickActions: {
    open: boolean;
    date: Date | null;
    staffId?: string;
    position?: { x: number; y: number } | null;
  };
  onCloseQuickActions: (restoreFocus?: boolean) => void;
  onAddAppointmentFromQuickAction: (date: Date, staffId?: string) => void;
  onSwitchViewFromQuickAction: (mode: CalendarViewMode, date: Date) => void;
  bookingDraft: { branchId: string; date: Date; staffId?: string; isOpen: boolean } | null;
  bookingDisabled: boolean;
  onBookingVisibilityChange: (open: boolean) => void;
  onCloseBooking: () => void;
  onRestoreBookingFocus: () => void;
  setSelectedSlot: (
    slot: { staffMemberId?: string; startTime: Date; durationMinutes?: number } | null,
  ) => void;
  branches: CalendarBranch[];
  services: CalendarService[];
  activeBranchId?: string;
  appointments: Appointment[];
  selectedAppointment: Appointment | null;
  setSelectedAppointment: (apt: Appointment | null) => void;
  activeBranchName?: string;
}

export function CalendarOverlays({
  onRefresh,
  isRefreshing,
  isViewsSheetOpen,
  setIsViewsSheetOpen,
  isTeamSheetOpen,
  setIsTeamSheetOpen,
  viewMode,
  setViewMode,
  effectiveStaffMembers,
  selectedStaffIds,
  onSelectStaffIds,
  quickActions,
  onCloseQuickActions,
  onAddAppointmentFromQuickAction,
  onSwitchViewFromQuickAction,
  bookingDraft,
  bookingDisabled,
  onBookingVisibilityChange,
  onCloseBooking,
  onRestoreBookingFocus,
  setSelectedSlot,
  branches,
  services,
  activeBranchId,
  appointments,
  selectedAppointment,
  setSelectedAppointment,
  activeBranchName,
}: CalendarOverlaysProps) {
  const [viewCustomerId, setViewCustomerId] = useState<string | null>(null);
  const resumeRef = useRef<HTMLButtonElement>(null);

  const activeBookings = useMemo(
    () => appointments.filter((a) => a.status !== 'cancelled' && a.status !== 'no_show'),
    [appointments],
  );
  const canResumeBooking = bookingDraft?.branchId === activeBranchId;
  const isBookingOpen = Boolean(bookingDraft?.isOpen && canResumeBooking);

  return (
    <>
      {/* 1. Mobile Floating Action Buttons */}
      <CalendarMobileFabs
        onRefresh={onRefresh}
        onOpenTeamSelector={() => setIsTeamSheetOpen(true)}
        isRefreshing={isRefreshing}
      />

      {/* 2. Mobile Calendar Views Sheet */}
      <CalendarViewsSheet
        open={isViewsSheetOpen}
        onOpenChange={setIsViewsSheetOpen}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />

      {/* 3. Mobile Team Selector Sheet */}
      <CalendarTeamSheet
        open={isTeamSheetOpen}
        onOpenChange={setIsTeamSheetOpen}
        staffMembers={effectiveStaffMembers}
        selectedStaffIds={selectedStaffIds}
        onSelectStaffIds={onSelectStaffIds}
      />

      {/* 4. Quick Actions Popover */}
      {quickActions.open && quickActions.date && (
        <CalendarQuickActionsPopover
          open={quickActions.open}
          date={quickActions.date}
          staffId={quickActions.staffId}
          viewMode={viewMode}
          position={quickActions.position}
          onClose={onCloseQuickActions}
          onAddAppointment={onAddAppointmentFromQuickAction}
          bookingDisabled={bookingDisabled}
          onSwitchView={onSwitchViewFromQuickAction}
        />
      )}

      {/* 5. Slide-Over Booking Stack (All Viewports: Right Sheet on desktop/tablet, Bottom Sheet on mobile) */}
      {bookingDraft && (
        <BookingSlideOver
          open={isBookingOpen}
          onOpenChange={(isOpen) => !isOpen && onCloseBooking()}
          onRestoreFocus={() => {
            if (resumeRef.current && !resumeRef.current.disabled) resumeRef.current.focus();
            else onRestoreBookingFocus();
          }}
          onMinimize={() => onBookingVisibilityChange(false)}
          onViewProfile={(customerId) => setViewCustomerId(customerId)}
          branches={branches}
          staffMembers={effectiveStaffMembers}
          services={services}
          initialDate={bookingDraft.date}
          initialStaffId={bookingDraft.staffId}
          defaultBranchId={bookingDraft.branchId}
          existingAppointments={activeBookings}
          onSlotChange={setSelectedSlot}
        />
      )}

      {/* 6. Minimized Draft Booking Resumable Pill (Point 5) */}
      {bookingDraft && !isBookingOpen && (
        <div className="fixed bottom-5 right-6 z-40 animate-slide-in-bottom">
          <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-card bg-surface border border-border shadow-lg">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary shrink-0">
              <CalendarIcon className="h-4 w-4" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-xs font-bold text-primary truncate">Draft booking in progress</p>
              <p className="text-3xs text-muted-foreground truncate">
                {canResumeBooking
                  ? 'Resume to restore the appointment'
                  : 'Switch back to the draft’s location to resume'}
              </p>
            </div>
            <Button
              ref={resumeRef}
              type="button"
              size="sm"
              onClick={() => onBookingVisibilityChange(true)}
              disabled={!canResumeBooking || bookingDisabled}
              className="rounded-btn text-xs font-semibold h-7 px-3 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer ml-1"
            >
              Resume
            </Button>
            <button
              type="button"
              onClick={onCloseBooking}
              className="p-1 rounded-full text-muted-foreground hover:text-primary transition-colors cursor-pointer"
              aria-label="Discard draft"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 7. Appointment Details & Status Actions Drawer */}
      {selectedAppointment && (
        <AppointmentDetailsDrawer
          appointment={selectedAppointment}
          open
          onClose={() => setSelectedAppointment(null)}
          branchName={activeBranchName}
          onViewCustomer={(customerId) => setViewCustomerId(customerId)}
        />
      )}

      {/* 8. Customer Profile Drawer in-place without page navigation (Point 9) */}
      {viewCustomerId && (
        <CustomerDetailDrawer
          customerId={viewCustomerId}
          isOpen={Boolean(viewCustomerId)}
          onClose={() => setViewCustomerId(null)}
          onEdit={() => setViewCustomerId(null)}
        />
      )}
    </>
  );
}
