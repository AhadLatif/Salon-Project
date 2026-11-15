'use client';

import { Button, Input } from '@salon/ui';
import { X } from 'lucide-react';
import { useState } from 'react';
import { useCancelAppointment } from '../hooks';

interface AppointmentCancelModalProps {
  appointmentId: string;
  branchId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export function AppointmentCancelModal({
  appointmentId,
  branchId,
  onSuccess,
  onCancel,
}: AppointmentCancelModalProps) {
  const [cancelReason, setCancelReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const cancelMutation = useCancelAppointment();

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await cancelMutation.mutateAsync({
        appointmentId,
        reason: cancelReason.trim() || 'Client requested cancellation',
        branchId,
      });
      onSuccess();
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || 'Failed to cancel appointment.');
    }
  };

  return (
    <form
      onSubmit={handleConfirmCancel}
      className="rounded-card border border-danger/20 bg-danger-subtle p-4 space-y-3 animate-step-enter"
    >
      <div className="flex items-center justify-between">
        <h5 className="text-xs font-bold text-danger">Cancel Appointment</h5>
        <button
          type="button"
          onClick={onCancel}
          className="p-1 text-muted-foreground hover:text-primary cursor-pointer"
          aria-label="Back"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {errorMsg && <p className="text-3xs text-danger font-semibold">{errorMsg}</p>}

      <Input
        placeholder="Reason for cancellation (optional)..."
        value={cancelReason}
        onChange={(e) => setCancelReason(e.target.value)}
        className="h-8 text-xs bg-surface border-border"
        autoFocus
      />

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onCancel}
          className="flex-1 rounded-btn text-xs font-semibold h-8 border-border"
        >
          Back
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={cancelMutation.isPending}
          className="flex-1 rounded-btn bg-danger text-white text-xs font-semibold h-8 cursor-pointer hover:bg-danger/90"
        >
          {cancelMutation.isPending ? 'Cancelling...' : 'Confirm'}
        </Button>
      </div>
    </form>
  );
}
