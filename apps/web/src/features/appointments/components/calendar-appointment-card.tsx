'use client';

import { memo, useState } from 'react';
import { useActiveBusiness } from '@/features/business/context';
import { useCapability } from '@/features/rbac';
import { appointmentAccess } from '../access';
import type { Appointment, AppointmentStatus } from '../types';
import { formatAppointmentMoney } from '../utils/appointment-money';
import {
  formatBranchTimeDisplay,
  formatInBranchZone,
  normalizeTimeZone,
} from '../utils/branch-timezone';
import { setElementCardBounds } from '../utils/calendar-grid-math';
import { CalendarAppointmentHoverCard } from './calendar-appointment-hover-card';

interface CalendarAppointmentCardProps {
  appointment: Appointment;
  onClick: (appointment: Appointment) => void;
  pixelsPerMinute?: number;
  startHour?: number;
  branchTimezone?: string | null;
  subColumnIndex?: number;
  totalSubColumns?: number;
  staffColor?: string | null;
}

/** Team-member calendar colour token → solid tinted fill + accent edge (static class names). */
const STAFF_COLOR_MAP: Record<string, string> = {
  'service-1': 'bg-service-1/25 border-l-service-1',
  'service-2': 'bg-service-2/25 border-l-service-2',
  'service-3': 'bg-service-3/25 border-l-service-3',
  'service-4': 'bg-service-4/25 border-l-service-4',
  'service-5': 'bg-service-5/25 border-l-service-5',
  'service-6': 'bg-service-6/25 border-l-service-6',
  'service-7': 'bg-service-7/25 border-l-service-7',
  'service-8': 'bg-service-8/25 border-l-service-8',
  'service-9': 'bg-service-9/25 border-l-service-9',
};
const DEFAULT_STAFF_COLOR = 'bg-service-5/25 border-l-service-5';

/** Deterministic palette assignment when team member calendar_color is not yet configured in DB. */
function getStaffColorClass(staffMemberId?: string | null, staffColor?: string | null): string {
  if (staffColor && STAFF_COLOR_MAP[staffColor]) {
    return STAFF_COLOR_MAP[staffColor];
  }
  if (!staffMemberId) return DEFAULT_STAFF_COLOR;
  let hash = 0;
  for (let i = 0; i < staffMemberId.length; i++) {
    hash = (hash << 5) - hash + staffMemberId.charCodeAt(i);
    hash |= 0;
  }
  const colorIndex = (Math.abs(hash) % 9) + 1;
  return STAFF_COLOR_MAP[`service-${colorIndex}`] ?? DEFAULT_STAFF_COLOR;
}

const STATUS_LABELS: Record<AppointmentStatus, string> = {
  pending: 'Booked',
  confirmed: 'Confirmed',
  checked_in: 'Checked in',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No show',
};

export const CalendarAppointmentCard = memo(function CalendarAppointmentCard({
  appointment,
  onClick,
  pixelsPerMinute = 1.2,
  startHour = 8,
  branchTimezone,
  subColumnIndex = 0,
  totalSubColumns = 1,
  staffColor,
}: CalendarAppointmentCardProps) {
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const { allowed: canViewFinancials } = useCapability(appointmentAccess.viewFinancials);
  const { activeBranch, branches } = useActiveBusiness();
  const currency =
    activeBranch?.id === appointment.branchId
      ? activeBranch.currency
      : branches.find((branch) => branch.id === appointment.branchId)?.currency;
  const effectiveTimeZone = normalizeTimeZone(branchTimezone ?? activeBranch?.timezone);
  const startParts = formatInBranchZone(appointment.scheduledStartAt, effectiveTimeZone);

  const top =
    Math.max(0, startParts.hour * 60 + startParts.minute - startHour * 60) * pixelsPerMinute;
  const totalDuration = appointment.segments.reduce((acc, s) => acc + (s.durationMinutes || 30), 0);
  const height = Math.max(totalDuration * pixelsPerMinute, 18);

  const primarySegment = appointment.segments[0];
  const serviceName = primarySegment?.serviceName || 'Service';
  const price =
    currency && primarySegment?.unitPrice
      ? formatAppointmentMoney(primarySegment.unitPrice, currency)
      : '';

  const startFormatted = formatBranchTimeDisplay(appointment.scheduledStartAt, effectiveTimeZone);
  const endFormatted = formatBranchTimeDisplay(appointment.scheduledEndAt, effectiveTimeZone);
  const timeRangeLabel = `${startFormatted} - ${endFormatted}`;

  const isFinished = appointment.status === 'completed' || appointment.status === 'no_show';
  const staffFill = getStaffColorClass(primarySegment?.staffMemberId, staffColor);
  const fill = isFinished
    ? 'bg-surface-faded border-l-gray-400 text-muted-foreground'
    : `${staffFill} text-primary`;
  const isCheckedIn = appointment.status === 'checked_in' || appointment.status === 'in_progress';

  return (
    <div
      ref={(el) => setElementCardBounds(el, top, height, subColumnIndex, totalSubColumns)}
      className="absolute z-20"
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setAnchorRect(e.currentTarget.getBoundingClientRect());
      }}
      onPointerLeave={() => setAnchorRect(null)}
    >
      {/* Flush tile: no radius, no side gaps; a surface-coloured seam separates stacked tiles. */}
      <button
        type="button"
        onClick={() => onClick(appointment)}
        aria-label={`Appointment for ${appointment.customerName || 'client'} from ${timeRangeLabel}`}
        className={`flex h-full w-full cursor-pointer flex-col items-start justify-start overflow-hidden border-b border-l-4 border-b-surface px-2 py-0.5 text-left transition-[filter] duration-150 ease-out hover:brightness-95 ${fill} ${
          isCheckedIn ? 'ring-1 ring-inset ring-primary/40' : ''
        }`}
      >
        <span className="w-full truncate text-xs font-semibold leading-tight">
          <span className="mr-1 font-medium opacity-70">{startFormatted}</span>
          {appointment.customerName ||
            (appointment.bookingChannel === 'walk_in' ? 'Walk-In' : 'Client booking')}
        </span>
        {height >= 40 && (
          <span className="flex w-full items-center justify-between gap-1 text-3xs leading-tight opacity-80">
            <span className="truncate">{serviceName}</span>
            {canViewFinancials && price && height >= 56 && (
              <span className="shrink-0 font-semibold">{price}</span>
            )}
          </span>
        )}
      </button>

      {anchorRect && (
        <CalendarAppointmentHoverCard
          appointment={appointment}
          anchorRect={anchorRect}
          timeRangeLabel={timeRangeLabel}
          statusLabel={STATUS_LABELS[appointment.status]}
          showPrice={canViewFinancials}
          currency={currency}
        />
      )}
    </div>
  );
});
