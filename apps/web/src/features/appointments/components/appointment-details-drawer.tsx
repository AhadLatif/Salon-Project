'use client';

import { Button, Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import { AlertCircle, Calendar, CheckCircle2, Play, Store, User, UserCheck, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useActiveBusiness } from '@/features/business/context';
import { useCapability } from '@/features/rbac';
import { appointmentAccess } from '../access';
import { useUpdateAppointmentStatus } from '../hooks';
import type { Appointment, AppointmentStatus } from '../types';
import { formatAppointmentMoney, toAppointmentMinorUnits } from '../utils/appointment-money';
import {
  formatBranchDateDisplay,
  formatBranchTimeDisplay,
  normalizeTimeZone,
} from '../utils/branch-timezone';
import { AppointmentCancelModal } from './appointment-cancel-modal';
import { AppointmentDetailsStatusHeader } from './appointment-details-status-header';
import { AppointmentRescheduleModal } from './appointment-reschedule-modal';

interface AppointmentDetailsDrawerProps {
  appointment: Appointment | null;
  open: boolean;
  onClose: () => void;
  branchName?: string;
  branchTimezone?: string | null;
  onViewCustomer?: (customerId: string) => void;
}

export function AppointmentDetailsDrawer({
  appointment,
  open,
  onClose,
  branchName,
  branchTimezone,
  onViewCustomer,
}: AppointmentDetailsDrawerProps) {
  const [isCancelling, setIsCancelling] = useState(false);
  const [isRescheduling, setIsRescheduling] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { activeBranch, branches } = useActiveBusiness();

  const { allowed: canViewClientContact } = useCapability(appointmentAccess.viewClientContact);
  const { allowed: canViewFinancials } = useCapability(appointmentAccess.viewFinancials);
  const { allowed: canUpdateBooking } = useCapability(appointmentAccess.updateBooking);
  const { allowed: canCancelBooking } = useCapability(appointmentAccess.cancelBooking);

  const updateStatusMutation = useUpdateAppointmentStatus();

  if (!appointment) return null;

  const matchedBranch = branches.find((b) => b.id === appointment.branchId);
  const effectiveTimeZone = normalizeTimeZone(
    branchTimezone ?? matchedBranch?.timezone ?? activeBranch?.timezone,
  );

  const startDate = new Date(appointment.scheduledStartAt);
  const endDate = new Date(appointment.scheduledEndAt);

  const formattedDate = formatBranchDateDisplay(startDate, effectiveTimeZone);
  const timeRange = `${formatBranchTimeDisplay(startDate, effectiveTimeZone)} - ${formatBranchTimeDisplay(endDate, effectiveTimeZone)}`;
  const totalDuration = appointment.segments.reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
  const totalPriceCents = appointment.segments.reduce(
    (acc, s) => acc + toAppointmentMinorUnits(s.unitPrice),
    0,
  );

  const rawPhone = appointment.customerPhone?.trim();
  const maskedPhone = rawPhone
    ? rawPhone.length > 4
      ? `•••• ••• ${rawPhone.slice(-4)}`
      : '••••••••••'
    : null;

  const handleStatusTransition = async (newStatus: AppointmentStatus) => {
    setErrorMsg(null);
    try {
      await updateStatusMutation.mutateAsync({
        appointmentId: appointment.id,
        status: newStatus,
        branchId: appointment.branchId,
      });
      toast.success(`Appointment status updated to ${newStatus.replace('_', ' ')}`);
      onClose();
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || 'Failed to update appointment status.');
    }
  };

  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <SheetContent
        side="right"
        hideCloseButton
        className="p-0 flex flex-col w-full max-w-md h-full bg-surface shadow-xl border-l border-border"
      >
        <SheetTitle className="sr-only">Appointment Details</SheetTitle>
        <SheetDescription className="sr-only">
          Status, client info, scheduled services, and appointment actions.
        </SheetDescription>

        {/* Desktop Floating Close Button */}
        <div className="hidden md:flex absolute -left-12 top-5 z-50">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-primary shadow-md hover:bg-surface-faded border border-border cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Fresha-Style Top Header Banner with Status Dropdown */}
        <AppointmentDetailsStatusHeader
          status={appointment.status}
          startDate={startDate}
          timeZone={effectiveTimeZone}
          isUpdatingStatus={updateStatusMutation.isPending}
          onStatusChange={handleStatusTransition}
          onReschedule={() => setIsRescheduling(true)}
          onCancel={() => setIsCancelling(true)}
          onClose={onClose}
        />

        {/* Content Scrollpane */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-none">
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-card border border-danger/20 bg-danger-subtle p-3 text-xs text-danger">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <p>{errorMsg}</p>
            </div>
          )}

          {/* Client Card */}
          <div className="rounded-card border border-border bg-surface-faded/40 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-3xs font-bold uppercase tracking-wider text-muted-foreground">
                Client Information
              </span>
              {canViewClientContact && appointment.businessCustomerId && (
                <button
                  type="button"
                  onClick={() => {
                    if (onViewCustomer && appointment.businessCustomerId) {
                      onViewCustomer(appointment.businessCustomerId);
                    }
                  }}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  View profile
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface border border-border text-xs font-bold text-primary shrink-0">
                <User className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-primary truncate">
                  {appointment.customerName ||
                    (appointment.bookingChannel === 'walk_in'
                      ? 'Walk-In Client'
                      : 'Client Booking')}
                </h4>
                {appointment.customerPhone && (
                  <p className="text-xs text-muted-foreground">
                    {canViewClientContact ? appointment.customerPhone : maskedPhone}
                  </p>
                )}
                {appointment.customerEmail && canViewClientContact && (
                  <p className="text-xs text-muted-foreground">{appointment.customerEmail}</p>
                )}
              </div>
            </div>
          </div>

          {/* Time & Location */}
          <div className="space-y-3 rounded-card border border-border p-3.5 bg-surface">
            <div className="flex items-center gap-3">
              <Calendar className="h-4 w-4 text-primary shrink-0" />
              <div>
                <p className="text-xs font-bold text-primary">{formattedDate}</p>
                <p className="text-3xs text-muted-foreground">
                  {timeRange} ({totalDuration} mins)
                </p>
              </div>
            </div>

            {branchName && (
              <div className="flex items-center gap-3 border-t border-border/60 pt-2.5">
                <Store className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-xs text-primary font-medium">{branchName}</span>
              </div>
            )}
          </div>

          {/* Service Segments List */}
          <div className="space-y-2.5">
            <span className="text-3xs font-bold uppercase tracking-wider text-muted-foreground">
              Services ({appointment.segments.length})
            </span>

            <div className="space-y-2">
              {appointment.segments.map((seg, idx) => (
                <div
                  key={seg.id || idx}
                  className="flex items-center justify-between rounded-card border border-border p-3 bg-surface shadow-sm"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-primary truncate">{seg.serviceName}</p>
                    <p className="text-3xs text-muted-foreground">
                      Staff: <span className="font-semibold text-primary">{seg.staffName}</span> •{' '}
                      {seg.durationMinutes} min
                    </p>
                    {seg.notes && (
                      <p className="text-3xs text-muted-foreground mt-1 italic">"{seg.notes}"</p>
                    )}
                  </div>

                  {canViewFinancials && (
                    <span className="text-xs font-bold text-primary shrink-0">
                      {formatAppointmentMoney(seg.unitPrice, matchedBranch?.currency)}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Total Summary */}
            {canViewFinancials && (
              <div className="flex items-center justify-between rounded-card bg-surface-faded/40 p-3 border border-border">
                <span className="text-xs font-bold text-primary">Total Amount</span>
                <span className="text-sm font-bold text-primary">
                  {formatAppointmentMoney(totalPriceCents, matchedBranch?.currency)}
                </span>
              </div>
            )}
          </div>

          {/* Reschedule Inline Panel */}
          {isRescheduling && (
            <AppointmentRescheduleModal
              appointmentId={appointment.id}
              branchId={appointment.branchId}
              branchTimezone={effectiveTimeZone}
              initialDate={startDate}
              onSuccess={() => {
                toast.success('Appointment rescheduled successfully.');
                setIsRescheduling(false);
                onClose();
              }}
              onCancel={() => setIsRescheduling(false)}
            />
          )}

          {/* Cancel Inline Panel */}
          {isCancelling && (
            <AppointmentCancelModal
              appointmentId={appointment.id}
              branchId={appointment.branchId}
              onSuccess={() => {
                toast.success('Appointment cancelled successfully.');
                setIsCancelling(false);
                onClose();
              }}
              onCancel={() => setIsCancelling(false)}
            />
          )}
        </div>

        {/* Footer Actions — Status Transition Machine */}
        {(canUpdateBooking || canCancelBooking) && (
          <div className="border-t border-border p-4 bg-surface space-y-2 shrink-0">
            {canUpdateBooking && appointment.status === 'confirmed' && (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleStatusTransition('checked_in')}
                  disabled={updateStatusMutation.isPending}
                  className="rounded-btn text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Check-in</span>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleStatusTransition('in_progress')}
                  disabled={updateStatusMutation.isPending}
                  className="rounded-btn bg-primary text-primary-foreground text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Start Service</span>
                </Button>
              </div>
            )}

            {canUpdateBooking && appointment.status === 'checked_in' && (
              <Button
                type="button"
                size="sm"
                onClick={() => handleStatusTransition('in_progress')}
                disabled={updateStatusMutation.isPending}
                className="w-full rounded-btn bg-primary text-primary-foreground text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Start Service</span>
              </Button>
            )}

            {canUpdateBooking && appointment.status === 'in_progress' && (
              <Button
                type="button"
                size="sm"
                onClick={() => handleStatusTransition('completed')}
                disabled={updateStatusMutation.isPending}
                className="w-full rounded-btn bg-primary text-primary-foreground text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Complete Appointment</span>
              </Button>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
