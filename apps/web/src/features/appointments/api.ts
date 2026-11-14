import { ApiError, partnerApi, unwrap } from '@/lib/api-client';
import type {
  Appointment,
  CalendarService,
  CalendarStaffMember,
  CreateAppointmentInput,
  FetchAppointmentsParams,
  FetchAppointmentsResult,
  GetAppointmentByIdQuery,
  UpdateAppointmentStatusInput,
} from './types';

export class AppointmentApiError extends ApiError {
  constructor(status: number, message: string, details?: Record<string, string>) {
    super(status, message, details);
    this.name = 'AppointmentApiError';
  }
}

export const CALENDAR_PAGE_LIMIT = 100;
export const MAX_CALENDAR_PAGES = 10;

/**
 * Pure adapter mapping backend `ServiceResponse` (`defaultPrice`, `defaultDurationMinutes`, etc.)
 * or legacy shapes onto the frontend `CalendarService` view model (`FE-05`).
 */
export function mapServiceDtoToCalendarService(dto: Record<string, unknown>): CalendarService {
  const rawPrice = dto.defaultPrice ?? dto.price ?? '0.00';
  const rawDuration = dto.defaultDurationMinutes ?? dto.durationMinutes ?? 30;
  const parsedDuration = Number(rawDuration);

  return {
    id: String(dto.id ?? ''),
    name: String(dto.name ?? 'Service'),
    price: typeof rawPrice === 'string' && rawPrice.trim() ? rawPrice.trim() : String(rawPrice),
    durationMinutes: Number.isFinite(parsedDuration) && parsedDuration > 0 ? parsedDuration : 30,
    categoryId: typeof dto.categoryId === 'string' ? dto.categoryId : undefined,
    categoryName:
      typeof dto.categoryName === 'string' && dto.categoryName.trim()
        ? dto.categoryName.trim()
        : null,
    bufferBeforeMinutes:
      typeof dto.bufferBeforeMinutes === 'number' && Number.isFinite(dto.bufferBeforeMinutes)
        ? dto.bufferBeforeMinutes
        : 0,
    bufferAfterMinutes:
      typeof dto.bufferAfterMinutes === 'number' && Number.isFinite(dto.bufferAfterMinutes)
        ? dto.bufferAfterMinutes
        : 0,
    color: typeof dto.color === 'string' ? dto.color : null,
    isBookable: typeof dto.isBookable === 'boolean' ? dto.isBookable : true,
    isActive: typeof dto.isActive === 'boolean' ? dto.isActive : true,
  };
}

/**
 * Pure adapter mapping backend `StaffMemberResponse` onto `CalendarStaffMember` (`FE-05`).
 */
export function mapStaffDtoToCalendarStaff(dto: Record<string, unknown>): CalendarStaffMember {
  return {
    id: String(dto.id ?? ''),
    displayName: String(dto.displayName ?? 'Team Member'),
    email: typeof dto.email === 'string' ? dto.email : null,
    jobTitle: typeof dto.jobTitle === 'string' ? dto.jobTitle : null,
    avatarUrl: typeof dto.avatarUrl === 'string' ? dto.avatarUrl : null,
    status: typeof dto.status === 'string' ? dto.status : 'active',
    branchIds: Array.isArray(dto.branchIds) ? (dto.branchIds as string[]) : undefined,
    serviceIds: Array.isArray(dto.serviceIds) ? (dto.serviceIds as string[]) : undefined,
    calendarColor:
      typeof dto.calendarColor === 'string'
        ? dto.calendarColor
        : typeof dto.color === 'string'
          ? dto.color
          : null,
  };
}

async function fetchAppointmentsPage(
  businessId: string,
  params: FetchAppointmentsParams,
  limit: number,
  offset: number,
  signal?: AbortSignal,
): Promise<{ appointments: Appointment[]; total: number }> {
  const header: { 'x-business-id': string; 'x-branch-id'?: string } = {
    'x-business-id': businessId,
    ...(params.branchId ? { 'x-branch-id': params.branchId } : {}),
  };

  const res = await partnerApi.GET('/api/v1/businesses/{businessId}/appointments', {
    params: {
      path: { businessId },
      header,
      query: {
        startDate: params.startDate,
        endDate: params.endDate,
        branchId: params.branchId,
        staffMemberId: params.staffMemberId,
        status: params.status,
        limit,
        offset,
      },
    },
    signal,
  });

  const data = unwrap<{ appointments?: Appointment[]; total?: number }>(res, AppointmentApiError);
  const envelopeMetaTotal = (res.data as { meta?: { total?: unknown } } | undefined)?.meta?.total;

  const appointments = Array.isArray(data?.appointments) ? data.appointments : [];
  const total =
    typeof data?.total === 'number'
      ? data.total
      : typeof envelopeMetaTotal === 'number'
        ? envelopeMetaTotal
        : appointments.length;

  return { appointments, total };
}

/**
 * Fetches all appointments within the requested range using bounded page traversal (`FE-15`).
 * If a branch has more than `CALENDAR_PAGE_LIMIT` (100) appointments in the range, traverses
 * subsequent pages up to `MAX_CALENDAR_PAGES` (1,000 appointments) while respecting `AbortSignal`.
 */
export async function fetchAppointments(
  businessId: string,
  params: FetchAppointmentsParams,
  signal?: AbortSignal,
): Promise<FetchAppointmentsResult> {
  const pageLimit = params.limit ?? CALENDAR_PAGE_LIMIT;
  const initialOffset = params.offset ?? 0;

  const firstPage = await fetchAppointmentsPage(
    businessId,
    params,
    pageLimit,
    initialOffset,
    signal,
  );

  // If the caller explicitly requested a single offset page, do not auto-traverse
  if (params.offset !== undefined) {
    return {
      appointments: firstPage.appointments,
      total: firstPage.total,
      isTruncated: firstPage.appointments.length + initialOffset < firstPage.total,
    };
  }

  const seenIds = new Set<string>();
  const allAppointments: Appointment[] = [];

  for (const apt of firstPage.appointments) {
    if (!seenIds.has(apt.id)) {
      seenIds.add(apt.id);
      allAppointments.push(apt);
    }
  }

  const total = firstPage.total;
  let pageIndex = 1;

  while (
    allAppointments.length < total &&
    firstPage.appointments.length >= pageLimit &&
    pageIndex < MAX_CALENDAR_PAGES
  ) {
    if (signal?.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }

    const nextOffset = pageIndex * pageLimit;
    const nextPage = await fetchAppointmentsPage(businessId, params, pageLimit, nextOffset, signal);

    if (nextPage.appointments.length === 0) {
      break;
    }

    for (const apt of nextPage.appointments) {
      if (!seenIds.has(apt.id)) {
        seenIds.add(apt.id);
        allAppointments.push(apt);
      }
    }

    if (nextPage.appointments.length < pageLimit) {
      break;
    }

    pageIndex += 1;
  }

  return {
    appointments: allAppointments,
    total,
    isTruncated: allAppointments.length < total,
  };
}

export async function fetchAppointmentById(
  businessId: string,
  appointmentId: string,
  branchId: string,
  _query: GetAppointmentByIdQuery = {},
): Promise<Appointment> {
  const res = await partnerApi.GET('/api/v1/businesses/{businessId}/appointments/{appointmentId}', {
    params: {
      path: { businessId, appointmentId },
      header: { 'x-business-id': businessId, 'x-branch-id': branchId },
    },
  });

  const data = unwrap<{ appointment: Appointment }>(res, AppointmentApiError);
  return data.appointment;
}

export async function createAppointment(
  businessId: string,
  input: CreateAppointmentInput,
): Promise<Appointment> {
  const res = await partnerApi.POST('/api/v1/businesses/{businessId}/appointments', {
    params: {
      path: { businessId },
      header: { 'x-business-id': businessId, 'x-branch-id': input.branchId },
    },
    body: {
      branchId: input.branchId,
      ...(input.businessCustomerId ? { businessCustomerId: input.businessCustomerId } : {}),
      scheduledStartAt: input.scheduledStartAt,
      bookingChannel: input.bookingChannel || 'business_dashboard',
      segments: input.segments,
    },
  });

  const data = unwrap<{ appointment: Appointment }>(res, AppointmentApiError);
  return data.appointment;
}

export async function updateAppointmentStatus(
  businessId: string,
  appointmentId: string,
  status: UpdateAppointmentStatusInput,
  branchId: string,
): Promise<Appointment> {
  const res = await partnerApi.PATCH(
    '/api/v1/businesses/{businessId}/appointments/{appointmentId}/status',
    {
      params: {
        path: { businessId, appointmentId },
        header: { 'x-business-id': businessId, 'x-branch-id': branchId },
      },
      body: { status },
    },
  );

  const data = unwrap<{ appointment: Appointment }>(res, AppointmentApiError);
  return data.appointment;
}

export async function cancelAppointment(
  businessId: string,
  appointmentId: string,
  reason: string,
  branchId: string,
): Promise<Appointment> {
  const res = await partnerApi.POST(
    '/api/v1/businesses/{businessId}/appointments/{appointmentId}/cancel',
    {
      params: {
        path: { businessId, appointmentId },
        header: { 'x-business-id': businessId, 'x-branch-id': branchId },
      },
      body: { cancellationReason: reason.trim() || 'Cancelled by staff' },
    },
  );

  const data = unwrap<{ appointment: Appointment }>(res, AppointmentApiError);
  return data.appointment;
}

export async function rescheduleAppointment(
  businessId: string,
  appointmentId: string,
  scheduledStartAt: string,
  branchId: string,
): Promise<Appointment> {
  const res = await partnerApi.POST(
    '/api/v1/businesses/{businessId}/appointments/{appointmentId}/reschedule',
    {
      params: {
        path: { businessId, appointmentId },
        header: { 'x-business-id': businessId, 'x-branch-id': branchId },
      },
      body: { scheduledStartAt },
    },
  );

  const data = unwrap<{ appointment: Appointment }>(res, AppointmentApiError);
  return data.appointment;
}

export async function fetchCalendarStaff(
  businessId: string,
  branchId?: string,
): Promise<CalendarStaffMember[]> {
  try {
    const res = await partnerApi.GET('/api/v1/businesses/{businessId}/staff', {
      params: {
        path: { businessId },
        ...(branchId ? { query: { branchId } as Record<string, string> } : {}),
      },
    });

    const data = unwrap<{
      staff?: Record<string, unknown>[];
      staffMembers?: Record<string, unknown>[];
    }>(res, AppointmentApiError);
    const rawList = data.staff ?? data.staffMembers ?? [];
    return rawList
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map(mapStaffDtoToCalendarStaff)
      .filter((member) => Boolean(member.id) && member.status !== 'inactive');
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'status' in err &&
      (err as { status: number }).status === 403
    ) {
      return [];
    }
    throw err;
  }
}

export async function fetchCalendarServices(
  businessId: string,
  branchId?: string,
): Promise<CalendarService[]> {
  const res = await partnerApi.GET('/api/v1/businesses/{id}/services', {
    params: {
      path: { id: businessId },
      ...(branchId ? { query: { branchId } as Record<string, string> } : {}),
    },
  });

  const data = unwrap<{ services?: Record<string, unknown>[] }>(res, AppointmentApiError);
  const rawServices = Array.isArray(data.services) ? data.services : [];

  return rawServices
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map(mapServiceDtoToCalendarService)
    .filter((service) => Boolean(service.id) && service.isActive !== false);
}
