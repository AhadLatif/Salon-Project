'use client';

import { Button } from '@salon/ui';
import { Calendar as CalendarIcon, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CustomerDetailDrawer } from '@/features/customers';
import { useIsMobile } from '@/lib/use-media-query';
import type {
  Appointment,
  CalendarBranch,
  CalendarFilters,
  CalendarService,
  CalendarStaffMember,
  CalendarViewMode,
} from '../types';
import { AppointmentDetailsDrawer } from './appointment-details-drawer';
import { BookingSlideOver } from './booking-slide-over';
import { CalendarMobileFabs } from './calendar-mobile-fabs';
import { CalendarQuickActionsPopover } from './calendar-quick-actions-popover';
import { CalendarTeamSheet } from './calendar-team-sheet';
import { CalendarViewsSheet } from './calendar-views-sheet';

export interface CalendarOverlaysProps {
  onRefresh: () => void;
  isLoadingAppointments: boolean;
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
  onCloseQuickActions: () => void;
  onAddAppointmentFromQuickAction: (date: Date, staffId?: string) => void;
  onSwitchViewFromQuickAction: (mode: CalendarViewMode, date: Date) => void;
  isNewModalOpen: boolean;
  setIsNewModalOpen: (open: boolean) => void;
  setSelectedSlot: (
    slot: { staffMemberId?: string; startTime: Date; durationMinutes?: number } | null,
  ) => void;
  branches: CalendarBranch[];
  services: CalendarService[];
  initialSlotDate?: Date;
  initialSlotStaffId?: string;
  filters: CalendarFilters;
  appointments: Appointment[];
  selectedAppointment: Appointment | null;
  setSelectedAppointment: (apt: Appointment | null) => void;
  activeBranchName?: string;
}

export function CalendarOverlays({
  onRefresh,
  isLoadingAppointments,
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
  isNewModalOpen,
  setIsNewModalOpen,
  setSelectedSlot,
  branches,
  services,
  initialSlotDate,
  initialSlotStaffId,
  filters,
  appointments,
  selectedAppointment,
  setSelectedAppointment,
  activeBranchName,
}: CalendarOverlaysProps) {
  const _isMobile = useIsMobile();
  const [viewCustomerId, setViewCustomerId] = useState<string | null>(null);

  const activeBookings = useMemo(
    () => appointments.filter((a) => a.status !== 'cancelled' && a.status !== 'no_show'),
    [appointments],
  );
  const [isMinimized, setIsMinimized] = useState(false);

  return (
    <>
      {/* 1. Mobile Floating Action Buttons */}
      <CalendarMobileFabs
        onRefresh={onRefresh}
        onOpenTeamSelector={() => setIsTeamSheetOpen(true)}
        isRefreshing={isLoadingAppointments}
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
          onSwitchView={onSwitchViewFromQuickAction}
        />
      )}

      {/* 5. Slide-Over Booking Stack (All Viewports: Right Sheet on desktop/tablet, Bottom Sheet on mobile) */}
      {isNewModalOpen && (
        <BookingSlideOver
          open={isNewModalOpen}
          onOpenChange={(isOpen) => {
            setIsNewModalOpen(isOpen);
            if (!isOpen && !isMinimized) setSelectedSlot(null);
          }}
          onMinimize={() => {
            setIsNewModalOpen(false);
            setIsMinimized(true);
          }}
          onViewProfile={(customerId) => setViewCustomerId(customerId)}
          branches={branches}
          staffMembers={effectiveStaffMembers}
          services={services}
          initialDate={initialSlotDate}
          initialStaffId={initialSlotStaffId}
          defaultBranchId={filters.branchId}
          existingAppointments={activeBookings}
          onSlotChange={setSelectedSlot}
        />
      )}

      {/* 6. Minimized Draft Booking Resumable Pill (Point 5) */}
      {isMinimized && !isNewModalOpen && (
        <div className="fixed bottom-5 right-6 z-40 animate-slide-in-bottom">
          <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-card bg-surface border border-border shadow-lg">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary shrink-0">
              <CalendarIcon className="h-4 w-4" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-xs font-bold text-primary truncate">Draft booking in progress</p>
              <p className="text-3xs text-muted-foreground truncate">
                Click resume to restore appointment
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setIsMinimized(false);
                setIsNewModalOpen(true);
              }}
              className="rounded-btn text-xs font-semibold h-7 px-3 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer ml-1"
            >
              Resume
            </Button>
            <button
              type="button"
              onClick={() => {
                setIsMinimized(false);
                setSelectedSlot(null);
              }}
              className="p-1 rounded-full text-muted-foreground hover:text-primary transition-colors cursor-pointer"
              aria-label="Discard draft"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 7. Appointment Details & Status Actions Drawer */}
      <AppointmentDetailsDrawer
        appointment={selectedAppointment}
        open={Boolean(selectedAppointment)}
        onClose={() => setSelectedAppointment(null)}
        branchName={activeBranchName}
        onViewCustomer={(customerId) => setViewCustomerId(customerId)}
      />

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
