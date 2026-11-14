'use client';

import { Button, DatePicker, TimePicker } from '@salon/ui';
import { X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useActiveBusiness } from '@/features/business/context';
import { useRescheduleAppointment } from '../hooks';
import {
  branchWallTimeToUtcIso,
  formatInBranchZone,
  normalizeTimeZone,
} from '../utils/branch-timezone';
import { humanizeBookingError } from '../utils/humanize-booking-error';

interface AppointmentRescheduleModalProps {
  appointmentId: string;
  branchId: string;
  branchTimezone?: string | null;
  initialDate: Date | string;
  onSuccess: () => void;
  onCancel: () => void;
}

export function AppointmentRescheduleModal({
  appointmentId,
  branchId,
  branchTimezone,
  initialDate,
  onSuccess,
  onCancel,
}: AppointmentRescheduleModalProps) {
  const { activeBranch, branches } = useActiveBusiness();

  const effectiveTimeZone = useMemo(() => {
    if (branchTimezone) return normalizeTimeZone(branchTimezone);
    const matchedBranch = branches.find((b) => b.id === branchId);
    return normalizeTimeZone(matchedBranch?.timezone ?? activeBranch?.timezone);
  }, [branchTimezone, branches, branchId, activeBranch?.timezone]);

  const initialBranchParts = useMemo(
    () => formatInBranchZone(initialDate, effectiveTimeZone),
    [initialDate, effectiveTimeZone],
  );

  const [rescheduleDate, setRescheduleDate] = useState(initialBranchParts.dateStr);
  const [rescheduleTime, setRescheduleTime] = useState(initialBranchParts.timeStr);
  const [hasUserEdited, setHasUserEdited] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const rescheduleMutation = useRescheduleAppointment();

  useEffect(() => {
    if (!hasUserEdited) {
      setRescheduleDate(initialBranchParts.dateStr);
      setRescheduleTime(initialBranchParts.timeStr);
    }
  }, [initialBranchParts.dateStr, initialBranchParts.timeStr, hasUserEdited]);

  const handleDateChange = (nextDate: string) => {
    setHasUserEdited(true);
    setRescheduleDate(nextDate);
  };

  const handleTimeChange = (nextTime: string) => {
    setHasUserEdited(true);
    setRescheduleTime(nextTime);
  };

  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!rescheduleDate || !rescheduleTime) {
      setErrorMsg('Please select a new date and time');
      return;
    }

    try {
      const scheduledStartAt = branchWallTimeToUtcIso(
        rescheduleDate,
        rescheduleTime,
        effectiveTimeZone,
      );
      await rescheduleMutation.mutateAsync({
        appointmentId,
        scheduledStartAt,
        branchId,
      });
      onSuccess();
    } catch (err: unknown) {
      const matchedBranch = branches.find((b) => b.id === branchId);
      setErrorMsg(
        humanizeBookingError((err as Error).message || 'Failed to reschedule appointment.', {
          branches,
          activeBranchId: branchId,
          activeBranchName: matchedBranch?.name ?? activeBranch?.name,
        }),
      );
    }
  };

  return (
    <form
      onSubmit={handleConfirmReschedule}
      className="rounded-card border border-border bg-surface-faded p-4 space-y-3 animate-step-enter"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h5 className="text-xs font-bold text-primary">Reschedule Appointment</h5>
          <span className="rounded-pill bg-surface border border-border px-2 py-0.5 text-3xs font-medium text-muted-foreground">
            {effectiveTimeZone}
          </span>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="p-1 text-muted-foreground hover:text-primary cursor-pointer"
          aria-label="Cancel"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {errorMsg && (
        <p role="alert" className="text-3xs text-danger font-semibold">
          {errorMsg}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <DatePicker
          value={rescheduleDate}
          onChange={handleDateChange}
          className="h-8 text-xs bg-surface border-border"
          placeholder="Date"
          showClear={false}
        />
        <TimePicker
          value={rescheduleTime}
          onChange={handleTimeChange}
          className="h-8 text-xs bg-surface border-border"
          placeholder="Time"
        />
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onCancel}
          className="flex-1 rounded-btn text-xs font-semibold h-8 border-border"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={rescheduleMutation.isPending}
          className="flex-1 rounded-btn bg-primary text-primary-foreground text-xs font-semibold h-8 cursor-pointer hover:bg-gray-800"
        >
          {rescheduleMutation.isPending ? 'Rescheduling...' : 'Confirm'}
        </Button>
      </div>
    </form>
  );
}
