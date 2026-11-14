import { ApiError, partnerApi, unwrap } from '@/lib/api-client';
import type {
  AddShiftInput,
  AssignBranchInput,
  AssignServiceInput,
  CreateStaffMemberInput,
  CreateStaffWorkScheduleInput,
  ResendInvitationResult,
  StaffBranchAssignment,
  StaffMember,
  StaffMemberDetail,
  StaffScheduleShift,
  StaffServiceAssignment,
  StaffWorkSchedule,
  UpdateStaffMemberInput,
} from './types';

export class StaffApiError extends ApiError {
  constructor(status: number, message: string, details?: Record<string, string>) {
    super(status, message, details);
    this.name = 'StaffApiError';
  }
}

export async function fetchStaffMembers(
  businessId: string,
  query?: { status?: 'active' | 'inactive' | 'all' },
  signal?: AbortSignal,
): Promise<StaffMember[]> {
  const res = await partnerApi.GET('/api/v1/businesses/{businessId}/staff', {
    params: {
      path: { businessId },
      query: query?.status ? { status: query.status } : undefined,
    },
    signal,
  });
  const data = unwrap<{ staff: StaffMember[] }>(res, StaffApiError);
  return data.staff ?? [];
}

export async function fetchStaffMemberDetails(
  businessId: string,
  staffMemberId: string,
  signal?: AbortSignal,
): Promise<StaffMemberDetail> {
  const res = await partnerApi.GET('/api/v1/businesses/{businessId}/staff/{staffMemberId}', {
    params: { path: { businessId, staffMemberId } },
    signal,
  });
  const data = unwrap<{ staff: StaffMemberDetail }>(res, StaffApiError);
  return data.staff;
}

export async function createStaffMember(
  businessId: string,
  payload: CreateStaffMemberInput,
): Promise<StaffMember> {
  const res = await partnerApi.POST('/api/v1/businesses/{businessId}/staff', {
    params: { path: { businessId } },
    // @ts-expect-error businessMemberId might be provided by backend context if omitted
    body: payload,
  });
  const data = unwrap<{ staff: StaffMember }>(res, StaffApiError);
  return data.staff;
}

export async function updateStaffMember(
  businessId: string,
  staffMemberId: string,
  payload: UpdateStaffMemberInput,
): Promise<StaffMember> {
  const res = await partnerApi.PATCH('/api/v1/businesses/{businessId}/staff/{staffMemberId}', {
    params: { path: { businessId, staffMemberId } },
    body: payload,
  });
  const data = unwrap<{ staff: StaffMember }>(res, StaffApiError);
  return data.staff;
}

export async function deactivateStaffMember(
  businessId: string,
  staffMemberId: string,
): Promise<void> {
  const res = await partnerApi.DELETE('/api/v1/businesses/{businessId}/staff/{staffMemberId}', {
    params: { path: { businessId, staffMemberId } },
  });
  unwrap<null>(res, StaffApiError);
}

export async function reactivateStaffMember(
  businessId: string,
  staffMemberId: string,
): Promise<StaffMember> {
  return updateStaffMember(businessId, staffMemberId, { status: 'active' });
}

export async function resendStaffInvitation(
  businessId: string,
  staffMemberId: string,
): Promise<ResendInvitationResult> {
  const res = await partnerApi.POST(
    '/api/v1/businesses/{businessId}/staff/{staffMemberId}/resend-invite',
    {
      params: { path: { businessId, staffMemberId } },
    },
  );
  const data = unwrap<{ invitation: ResendInvitationResult }>(res, StaffApiError);
  return data.invitation;
}

export async function cancelStaffInvitation(
  businessId: string,
  staffMemberId: string,
): Promise<{ message: string }> {
  const res = await partnerApi.POST(
    '/api/v1/businesses/{businessId}/staff/{staffMemberId}/cancel-invite',
    {
      params: { path: { businessId, staffMemberId } },
    },
  );
  const data = unwrap<{ message: string }>(res, StaffApiError);
  return data;
}

export async function assignServiceToStaff(
  businessId: string,
  staffMemberId: string,
  payload: AssignServiceInput,
): Promise<StaffServiceAssignment> {
  const res = await partnerApi.POST(
    '/api/v1/businesses/{businessId}/staff/{staffMemberId}/services',
    {
      params: { path: { businessId, staffMemberId } },
      body: payload,
    },
  );
  const data = unwrap<{ assignment: StaffServiceAssignment }>(res, StaffApiError);
  return data.assignment;
}

export async function unassignServiceFromStaff(
  businessId: string,
  staffMemberId: string,
  serviceId: string,
): Promise<void> {
  const res = await partnerApi.DELETE(
    '/api/v1/businesses/{businessId}/staff/{staffMemberId}/services/{serviceId}',
    {
      params: { path: { businessId, staffMemberId, serviceId } },
    },
  );
  unwrap<null>(res, StaffApiError);
}

export async function assignStaffToBranch(
  businessId: string,
  staffMemberId: string,
  payload: AssignBranchInput,
): Promise<StaffBranchAssignment> {
  const res = await partnerApi.POST(
    '/api/v1/businesses/{businessId}/staff/{staffMemberId}/branches',
    {
      params: { path: { businessId, staffMemberId } },
      body: payload,
    },
  );
  const data = unwrap<{ assignment: StaffBranchAssignment }>(res, StaffApiError);
  return data.assignment;
}

export async function unassignStaffFromBranch(
  businessId: string,
  staffMemberId: string,
  branchId: string,
): Promise<void> {
  const res = await partnerApi.DELETE(
    '/api/v1/businesses/{businessId}/staff/{staffMemberId}/branches/{branchId}',
    {
      params: { path: { businessId, staffMemberId, branchId } },
    },
  );
  unwrap<null>(res, StaffApiError);
}

export async function fetchStaffWorkSchedules(
  businessId: string,
  staffMemberId: string,
  branchId: string,
  signal?: AbortSignal,
): Promise<StaffWorkSchedule[]> {
  const res = await partnerApi.GET(
    '/api/v1/businesses/{businessId}/staff/{staffMemberId}/schedules',
    {
      params: {
        path: { businessId, staffMemberId },
      },
      headers: { 'x-branch-id': branchId },
      signal,
    },
  );
  const data = unwrap<{ schedules: StaffWorkSchedule[] }>(res, StaffApiError);
  return data.schedules ?? [];
}

export async function createStaffWorkSchedule(
  businessId: string,
  staffMemberId: string,
  payload: CreateStaffWorkScheduleInput,
): Promise<StaffWorkSchedule> {
  const res = await partnerApi.POST(
    '/api/v1/businesses/{businessId}/staff/{staffMemberId}/schedules',
    {
      params: { path: { businessId, staffMemberId } },
      headers: { 'x-branch-id': payload.branchId },
      body: payload,
    },
  );
  const data = unwrap<{ schedule: StaffWorkSchedule }>(res, StaffApiError);
  return data.schedule;
}

export async function addShiftToSchedule(
  businessId: string,
  staffMemberId: string,
  branchId: string,
  workScheduleId: string,
  payload: AddShiftInput,
): Promise<StaffScheduleShift> {
  const res = await partnerApi.POST(
    '/api/v1/businesses/{businessId}/staff/{staffMemberId}/schedules/{workScheduleId}/shifts',
    {
      params: { path: { businessId, staffMemberId, workScheduleId } },
      headers: { 'x-branch-id': branchId },
      body: payload,
    },
  );
  const data = unwrap<{ shift: StaffScheduleShift }>(res, StaffApiError);
  return data.shift;
}

export * from './types';
