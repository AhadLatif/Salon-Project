'use client';

import type { CalendarBranch, CalendarService, CalendarStaffMember } from '../types';
import { BookingSlideOver } from './booking-slide-over';

export interface NewAppointmentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branches: CalendarBranch[];
  staffMembers: CalendarStaffMember[];
  services: CalendarService[];
  initialDate?: Date;
  initialStaffId?: string;
  defaultBranchId?: string;
}

/**
 * Backward-compatible delegator to the right slide-over booking stack.
 */
export function NewAppointmentModal(props: NewAppointmentModalProps) {
  return <BookingSlideOver {...props} />;
}
