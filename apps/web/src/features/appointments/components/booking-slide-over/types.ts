import type { Customer } from '@/features/customers/types';
import type { CalendarBranch, CalendarService, CalendarStaffMember } from '../../types';

export interface DraftSegment {
  id: string; // client temporary ID
  serviceId: string;
  serviceName: string;
  staffMemberId: string;
  staffName: string;
  price: string;
  durationMinutes: number;
  startTime: Date;
  notes?: string;
  hasConflict?: boolean;
}

export type SlideOverMode = 'selecting' | 'summary' | 'edit-service';

export interface BookingSlideOverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRestoreFocus?: () => void;
  branches: CalendarBranch[];
  staffMembers: CalendarStaffMember[];
  services: CalendarService[];
  initialDate?: Date;
  initialStaffId?: string;
  defaultBranchId?: string;
  existingAppointments?: Array<{
    id: string;
    status?: string;
    scheduledStartAt: string;
    scheduledEndAt: string;
    segments: Array<{
      staffMemberId: string;
      startsAt: string;
      endsAt: string;
    }>;
  }>;
  onSlotChange?: (
    slot: { staffMemberId?: string; startTime: Date; durationMinutes?: number } | null,
  ) => void;
  inline?: boolean;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onMinimize?: () => void;
  onViewProfile?: (customerId: string) => void;
}

export type SelectedClient =
  | Customer
  | {
      id: string;
      firstName: string;
      lastName?: string | null;
      phoneNumber?: string | null;
      email?: string | null;
      isWalkIn?: boolean;
    };

export function getClientContactDisplay(client: SelectedClient | null | undefined): string {
  if (!client) return 'No contact details';
  if (('isWalkIn' in client && client.isWalkIn) || client.firstName.toLowerCase() === 'walk-in') {
    return 'Walk-In Booking';
  }
  const cleanEmail =
    client.email && !client.email.endsWith('.internal') && !client.email.includes('walkin')
      ? client.email
      : null;
  return client.phoneNumber || cleanEmail || 'No contact details';
}

export function isWalkInClient(client: SelectedClient | null | undefined): boolean {
  if (!client) return true;
  if ('isWalkIn' in client && client.isWalkIn) return true;
  return client.firstName.toLowerCase() === 'walk-in';
}
