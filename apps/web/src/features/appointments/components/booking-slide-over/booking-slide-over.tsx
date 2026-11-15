'use client';

import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useCreateAppointment } from '../../hooks';
import type { CalendarService } from '../../types';
import { normalizeTimeZone } from '../../utils/branch-timezone';
import { humanizeBookingError } from '../../utils/humanize-booking-error';
import { AppointmentSummaryPanel } from './appointment-summary-panel';
import { DesktopClientRail } from './desktop-client-rail';
import { DesktopFloatingActions } from './desktop-floating-actions';
import { EditServicePanel } from './edit-service-panel';
import {
  deriveBaseStartTimeFromEditedSegment,
  recomputeSequentialDraftSegments,
} from './segment-timing';
import { SelectClientColumn } from './select-client-column';
import { SelectServiceColumn } from './select-service-column';
import type { BookingSlideOverProps, DraftSegment, SelectedClient, SlideOverMode } from './types';

export function BookingSlideOver({
  open,
  onOpenChange,
  branches,
  staffMembers,
  services,
  initialDate,
  initialStaffId,
  defaultBranchId,
  existingAppointments = [],
  onSlotChange,
  isExpanded = false,
  onToggleExpand,
  onMinimize,
  onViewProfile,
}: BookingSlideOverProps) {
  const [mode, setMode] = useState<SlideOverMode>('selecting');
  const [showClientColumn, setShowClientColumn] = useState(false);
  const [selectedClient, setSelectedClient] = useState<SelectedClient | null>(null);
  const [segments, setSegments] = useState<DraftSegment[]>([]);
  const [editingSegmentId, setEditingSegmentId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const activeBranch = branches.find((b) => b.id === defaultBranchId) || branches[0];
  const activeBranchId = activeBranch?.id || defaultBranchId || '';
  const activeBranchTimeZone = normalizeTimeZone(activeBranch?.timezone);

  const createAppointmentMutation = useCreateAppointment();

  const prevOpenRef = useRef(open);

  // Sync state on open (preserve draft if resuming)
  useEffect(() => {
    if (!prevOpenRef.current && open && segments.length === 0) {
      setMode('selecting');
      setShowClientColumn(false);
      setSelectedClient(null);
      setSegments([]);
      setEditingSegmentId(null);
      setNotes('');
      setBookingError(null);
      setIsSaving(false);

      if (onSlotChange && initialDate) {
        onSlotChange({
          staffMemberId: initialStaffId,
          startTime: initialDate,
          durationMinutes: 30,
        });
      }
    } else if (!open && segments.length === 0) {
      if (onSlotChange) onSlotChange(null);
    }
    prevOpenRef.current = open;
  }, [open, segments.length, initialDate, initialStaffId, onSlotChange]);

  const handleSelectClient = (client: SelectedClient) => {
    setSelectedClient(client);
    setBookingError(null);
    setShowClientColumn(false);
    // If services are already added, return directly to summary instead of restarting selection
    if (segments.length > 0) {
      setMode('summary');
    }
  };

  const handleSelectService = (service: CalendarService) => {
    setBookingError(null);

    // Prioritize staff members qualified for this service
    const qualifiedStaff = staffMembers.filter((st) => {
      if (st.serviceIds && st.serviceIds.length > 0) {
        return st.serviceIds.includes(service.id);
      }
      return true;
    });

    const chosenStaff =
      qualifiedStaff.find((s) => s.id === initialStaffId) ||
      qualifiedStaff[0] ||
      staffMembers.find((s) => s.id === initialStaffId) ||
      staffMembers[0];

    const baseTime = segments[0]?.startTime ?? (initialDate ? new Date(initialDate) : new Date());

    const draftCandidate: DraftSegment = {
      id: `seg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      serviceId: service.id,
      serviceName: service.name,
      staffMemberId: chosenStaff?.id || '',
      staffName: chosenStaff?.displayName || 'Stylist',
      price: service.price,
      durationMinutes: service.durationMinutes,
      startTime: baseTime,
      hasConflict: false,
    };

    const nextSegments = recomputeSequentialDraftSegments(
      baseTime,
      [...segments, draftCandidate],
      existingAppointments,
    );

    setSegments(nextSegments);
    setMode('summary');
    syncSlotChange(nextSegments);
  };

  const syncSlotChange = (segs: DraftSegment[]) => {
    if (!onSlotChange || segs.length === 0) return;
    const dur = segs.reduce((acc, s) => acc + s.durationMinutes, 0);
    onSlotChange({
      staffMemberId: segs[0].staffMemberId,
      startTime: segs[0].startTime,
      durationMinutes: dur,
    });
  };

  const handleSaveEditedSegment = (updated: DraftSegment) => {
    setBookingError(null);
    const editedIndex = segments.findIndex((s) => s.id === updated.id);
    const replaced = segments.map((s) => (s.id === updated.id ? updated : s));
    const newBaseStartTime =
      editedIndex >= 0
        ? deriveBaseStartTimeFromEditedSegment(replaced, editedIndex, updated.startTime)
        : updated.startTime;

    const nextSegments = recomputeSequentialDraftSegments(
      newBaseStartTime,
      replaced,
      existingAppointments,
    );

    setSegments(nextSegments);
    setEditingSegmentId(null);
    setMode('summary');
    syncSlotChange(nextSegments);
  };

  const handleRemoveSegment = (segmentId: string) => {
    setBookingError(null);
    setSegments((prev) => {
      const filtered = prev.filter((s) => s.id !== segmentId);
      if (filtered.length === 0) {
        setMode('selecting');
        return [];
      }
      const baseTime = prev[0]?.startTime ?? (initialDate ? new Date(initialDate) : new Date());
      return recomputeSequentialDraftSegments(baseTime, filtered, existingAppointments);
    });
  };

  const handleChangeDate = (nextDate: Date) => {
    if (segments.length === 0) return;
    const nextSegments = recomputeSequentialDraftSegments(nextDate, segments, existingAppointments);
    setSegments(nextSegments);
    syncSlotChange(nextSegments);
  };

  const handleSaveAppointment = async () => {
    setBookingError(null);
    if (segments.length === 0) {
      toast.error('Please add at least one service to the booking.');
      return;
    }

    setIsSaving(true);
    try {
      const isWalkIn = !selectedClient || ('isWalkIn' in selectedClient && selectedClient.isWalkIn);
      const resolvedCustomerId = isWalkIn ? null : selectedClient.id;

      const primarySegment = segments[0];
      await createAppointmentMutation.mutateAsync({
        branchId: activeBranchId,
        businessCustomerId: resolvedCustomerId,
        scheduledStartAt: primarySegment.startTime.toISOString(),
        bookingChannel: isWalkIn ? 'walk_in' : 'business_dashboard',
        segments: segments.map((seg) => ({
          serviceId: seg.serviceId,
          staffMemberId: seg.staffMemberId,
          overrideDurationMinutes: seg.durationMinutes,
          notes: notes.trim() || undefined,
        })),
      });

      toast.success('Appointment booked successfully!');
      setSegments([]);
      setSelectedClient(null);
      setNotes('');
      setBookingError(null);
      onOpenChange(false);
    } catch (err: unknown) {
      const rawMessage = (err as Error).message || 'Failed to book appointment.';
      const message = humanizeBookingError(rawMessage, {
        services,
        staffMembers,
        branches,
        activeBranchId,
        activeBranchName: activeBranch?.name,
      });
      setBookingError(message);
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const editingSegmentIndex = segments.findIndex((s) => s.id === editingSegmentId);
  const editingSegment =
    (editingSegmentIndex >= 0 ? segments[editingSegmentIndex] : undefined) || segments[0];

  const mainColumnContent = (
    <>
      {mode === 'selecting' && (
        <SelectServiceColumn
          services={services}
          selectedClient={selectedClient}
          onSelectService={handleSelectService}
          onOpenClientColumn={() => setShowClientColumn(true)}
          onBack={segments.length > 0 ? () => setMode('summary') : undefined}
          onClose={() => onOpenChange(false)}
          isDualColumn={true}
        />
      )}

      {mode === 'summary' && (
        <AppointmentSummaryPanel
          selectedDate={segments[0]?.startTime || initialDate || new Date()}
          branchTimezone={activeBranchTimeZone}
          bookingError={bookingError}
          selectedClient={selectedClient}
          onChangeClient={() => setShowClientColumn(true)}
          onChangeDate={handleChangeDate}
          segments={segments}
          onEditSegment={(seg) => {
            setEditingSegmentId(seg.id);
            setMode('edit-service');
          }}
          onRemoveSegment={handleRemoveSegment}
          onAddService={() => setMode('selecting')}
          notes={notes}
          onNotesChange={setNotes}
          onSave={handleSaveAppointment}
          onCheckout={handleSaveAppointment}
          isSaving={isSaving}
          onClose={() => onOpenChange(false)}
        />
      )}

      {mode === 'edit-service' && editingSegment && (
        <EditServicePanel
          segment={editingSegment}
          segmentIndex={Math.max(0, editingSegmentIndex)}
          branchTimezone={activeBranchTimeZone}
          services={services}
          staffMembers={staffMembers}
          existingAppointments={existingAppointments}
          onSaveSegment={handleSaveEditedSegment}
          onDeleteSegment={(id) => {
            handleRemoveSegment(id);
            setEditingSegmentId(null);
          }}
          onBack={() => setMode('summary')}
          onClose={() => onOpenChange(false)}
        />
      )}
    </>
  );

  const panelContent = (
    <div className="flex flex-1 h-full w-full relative">
      {/* Desktop 3 Floating Action Buttons matching Fresha Reference Screens */}
      <DesktopFloatingActions
        onClose={() => onOpenChange(false)}
        onMinimize={onMinimize}
        onToggleExpand={onToggleExpand}
        isExpanded={isExpanded}
      />

      {/* Desktop View: Persistent Left Client Sub-Sheet + Right Main Column (desktop-01 to desktop-05) */}
      <div className="hidden md:flex flex-1 w-full h-full overflow-hidden">
        {/* Left Sub-Sheet: Collapsed rail (150px) or Expanded Client Selection (320px) — Persistent across summary & edit */}
        <DesktopClientRail
          showClientColumn={showClientColumn}
          selectedClient={selectedClient}
          onSelectClient={handleSelectClient}
          onOpenClientColumn={() => setShowClientColumn(true)}
          onCloseClientColumn={() => setShowClientColumn(false)}
          onClearClient={() => setSelectedClient(null)}
          onViewProfile={onViewProfile}
        />

        {/* Right Main Column: Service Selection, Summary, or Edit Service */}
        <div className="flex-1 h-full min-w-0 flex flex-col overflow-hidden bg-surface">
          {mainColumnContent}
        </div>
      </div>

      {/* Mobile View: Single-Column Stack (< md:) */}
      <div className="flex md:hidden flex-1 w-full h-full overflow-hidden">
        {showClientColumn ? (
          <SelectClientColumn
            selectedClient={selectedClient}
            onSelectClient={handleSelectClient}
            onClose={() => setShowClientColumn(false)}
          />
        ) : (
          mainColumnContent
        )}
      </div>
    </div>
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        hideCloseButton
        className={`p-0 flex flex-col bg-surface shadow-xl border-l border-border transition-[max-width] duration-200 ease-out ${
          showClientColumn
            ? 'w-full md:max-w-[880px]'
            : selectedClient
              ? 'w-full md:max-w-[840px]'
              : 'w-full md:max-w-[640px]'
        }`}
      >
        <SheetTitle className="sr-only">New Appointment Booking</SheetTitle>
        <SheetDescription className="sr-only">
          Select client, service, and allocate staff time slot.
        </SheetDescription>
        {panelContent}
      </SheetContent>
    </Sheet>
  );
}
