'use client';

import type { Appointment, CalendarBranch, CalendarService, CalendarStaffMember } from '../types';
import { BookingSlideOver } from './booking-slide-over';

export interface CalendarDockedBookingPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  branches: CalendarBranch[];
  staffMembers: CalendarStaffMember[];
  services: CalendarService[];
  initialDate?: Date;
  initialStaffId?: string;
  defaultBranchId?: string;
  existingAppointments: Appointment[];
  onSlotChange: (
    slot: { staffMemberId?: string; startTime: Date; durationMinutes?: number } | null,
  ) => void;
}

export function CalendarDockedBookingPanel({
  open,
  onOpenChange,
  isExpanded,
  onToggleExpand,
  branches,
  staffMembers,
  services,
  initialDate,
  initialStaffId,
  defaultBranchId,
  existingAppointments,
  onSlotChange,
}: CalendarDockedBookingPanelProps) {
  if (!open) return null;

  return (
    <aside
      className={`hidden md:flex ${
        isExpanded ? 'w-[760px]' : 'w-[440px] xl:w-[480px]'
      } shrink-0 h-full border-l border-border bg-surface relative z-20 transition-[width] duration-200 ease-out`}
    >
      <BookingSlideOver
        open={open}
        onOpenChange={onOpenChange}
        branches={branches}
        staffMembers={staffMembers}
        services={services}
        initialDate={initialDate}
        initialStaffId={initialStaffId}
        defaultBranchId={defaultBranchId}
        existingAppointments={existingAppointments}
        onSlotChange={onSlotChange}
        inline={true}
        isExpanded={isExpanded}
        onToggleExpand={onToggleExpand}
      />
    </aside>
  );
}
