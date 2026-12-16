'use client';

import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import { useState } from 'react';
import { toast } from 'sonner';
import { useIsMobile } from '@/lib/use-media-query';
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
  onRestoreFocus,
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
  const isMobile = useIsMobile();
  const [mode, setMode] = useState<SlideOverMode>('selecting');
  const [showClientColumn, setShowClientColumn] = useState(false);
  const [selectedClient, setSelectedClient] = useState<SelectedClient | null>(null);
  const [segments, setSegments] = useState<DraftSegment[]>([]);
  const [editingSegmentId, setEditingSegmentId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const activeBranch = defaultBranchId
    ? branches.find((branch) => branch.id === defaultBranchId)
    : branches[0];
  const activeBranchId = activeBranch?.id || defaultBranchId || '';
  const activeBranchTimeZone = normalizeTimeZone(activeBranch?.timezone);

  const createAppointmentMutation = useCreateAppointment();

  const requestClose = () => {
    if (!isSaving) onOpenChange(false);
  };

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
    if (isSaving) return;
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
          currency={activeBranch?.currency}
          selectedClient={selectedClient}
          onSelectService={handleSelectService}
          onOpenClientColumn={() => setShowClientColumn(true)}
          onBack={segments.length > 0 ? () => setMode('summary') : undefined}
          onClose={requestClose}
          isDualColumn={true}
        />
      )}

      {mode === 'summary' && (
        <AppointmentSummaryPanel
          selectedDate={segments[0]?.startTime || initialDate || new Date()}
          branchTimezone={activeBranchTimeZone}
          currency={activeBranch?.currency}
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
          isSaving={isSaving}
          onClose={requestClose}
        />
      )}

      {mode === 'edit-service' && editingSegment && (
        <EditServicePanel
          segment={editingSegment}
          segmentIndex={Math.max(0, editingSegmentIndex)}
          branchTimezone={activeBranchTimeZone}
          currency={activeBranch?.currency}
          services={services}
          staffMembers={staffMembers}
          existingAppointments={existingAppointments}
          onSaveSegment={handleSaveEditedSegment}
          onDeleteSegment={(id) => {
            handleRemoveSegment(id);
            setEditingSegmentId(null);
          }}
          onBack={() => setMode('summary')}
          onClose={requestClose}
        />
      )}
    </>
  );

  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && requestClose()}>
      <SheetContent
        side="right"
        hideCloseButton
        onCloseAutoFocus={(event) => {
          if (!onRestoreFocus) return;
          event.preventDefault();
          onRestoreFocus();
        }}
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
        <div className="relative flex h-full w-full flex-1">
          {!isMobile && (
            <DesktopFloatingActions
              onClose={requestClose}
              onMinimize={isSaving ? undefined : onMinimize}
              onToggleExpand={onToggleExpand}
              isExpanded={isExpanded}
            />
          )}
          <div className="flex h-full w-full flex-1 overflow-hidden">
            {!isMobile && (
              <DesktopClientRail
                showClientColumn={showClientColumn}
                selectedClient={selectedClient}
                onSelectClient={handleSelectClient}
                onOpenClientColumn={() => setShowClientColumn(true)}
                onCloseClientColumn={() => setShowClientColumn(false)}
                onClearClient={() => setSelectedClient(null)}
                onViewProfile={onViewProfile}
              />
            )}
            {isMobile && showClientColumn && (
              <SelectClientColumn
                selectedClient={selectedClient}
                onSelectClient={handleSelectClient}
                onClose={() => setShowClientColumn(false)}
              />
            )}
            <div
              className={`h-full min-w-0 flex-1 flex-col overflow-hidden bg-surface ${isMobile && showClientColumn ? 'hidden' : 'flex'}`}
            >
              {mainColumnContent}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
