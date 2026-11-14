export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'checked_in'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export type BookingChannel = 'marketplace' | 'business_dashboard' | 'walk_in';

export interface AppointmentSegment {
  id: string;
  appointmentId: string;
  serviceId: string;
  staffMemberId: string;
  serviceName: string;
  staffName: string;
  unitPrice: string;
  durationMinutes: number;
  processingTimeMinutes?: number;
  extraTimeMinutes?: number;
  bufferBeforeMinutes?: number;
  bufferAfterMinutes?: number;
  startsAt: string;
  endsAt: string;
  sequence: number;
  notes?: string | null;
}

export interface Appointment {
  id: string;
  businessId: string;
  branchId: string;
  businessCustomerId: string | null;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  status: AppointmentStatus;
  bookingChannel: BookingChannel;
  scheduledStartAt: string;
  scheduledEndAt: string;
  segments: AppointmentSegment[];
  cancellationReason?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarStaffMember {
  id: string;
  displayName: string;
  email?: string | null;
  jobTitle?: string | null;
  avatarUrl?: string | null;
  status?: string;
  branchIds?: string[];
  serviceIds?: string[];
  calendarColor?: string | null;
}

export interface CalendarService {
  id: string;
  name: string;
  durationMinutes: number;
  price: string;
  categoryId?: string;
  categoryName?: string | null;
  bufferBeforeMinutes?: number;
  bufferAfterMinutes?: number;
  color?: string | null;
  isBookable?: boolean;
  isActive?: boolean;
}

export interface FetchAppointmentsResult {
  appointments: Appointment[];
  total: number;
  isTruncated: boolean;
}

export interface CalendarBranch {
  id: string;
  name: string;
  timezone?: string;
  currency?: string;
}

export interface CalendarFilters {
  selectedDate: Date;
  branchId?: string;
  staffMemberId?: string;
  selectedStaffIds?: string[];
  status?: AppointmentStatus;
}

export type CalendarViewMode = 'day' | '3day' | 'week' | 'month';

export interface FetchAppointmentsParams {
  branchId?: string;
  staffMemberId?: string;
  businessCustomerId?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
}

export type GetAppointmentByIdQuery = Record<string, never>;

export type UpdateAppointmentStatusInput =
  | 'confirmed'
  | 'checked_in'
  | 'in_progress'
  | 'completed'
  | 'no_show';

export interface CreateAppointmentInput {
  branchId: string;
  businessCustomerId?: string | null;
  scheduledStartAt: string;
  bookingChannel?: BookingChannel;
  segments: {
    serviceId: string;
    staffMemberId: string;
    overrideDurationMinutes?: number;
    notes?: string;
  }[];
}
