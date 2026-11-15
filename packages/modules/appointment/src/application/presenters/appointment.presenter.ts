import type {
  AppointmentEntity,
  AppointmentSegmentEntity,
  AppointmentStatus,
  BookingChannel,
} from '../../domain/entities/appointment.entity.js';
import type { CustomerSnapshot } from '../ports/appointment-validators.port.js';

export interface AppointmentResponse {
  id: string;
  businessId: string;
  branchId: string;
  businessCustomerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  status: AppointmentStatus;
  bookingChannel: BookingChannel;
  scheduledStartAt: Date;
  scheduledEndAt: Date;
  createdByUserId: string | null;
  createdByBusinessMemberId: string | null;
  cancellationReason?: string | null | undefined;
  cancelledAt?: Date | null | undefined;
  cancelledByUserId?: string | null | undefined;
  cancelledByBusinessMemberId?: string | null | undefined;
  segments: AppointmentSegmentEntity[];
  createdAt: Date;
  updatedAt: Date;
}

export function toAppointmentResponse(
  appointment: AppointmentEntity,
  customer?: CustomerSnapshot | null,
): AppointmentResponse {
  const fullName = customer
    ? [customer.firstName, customer.lastName].filter(Boolean).join(' ').trim()
    : '';

  return {
    ...appointment,
    customerName: fullName || null,
    customerPhone: customer?.phoneNumber ?? null,
    customerEmail: customer?.email ?? null,
  };
}
