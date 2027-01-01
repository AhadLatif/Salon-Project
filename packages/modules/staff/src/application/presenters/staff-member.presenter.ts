import type { StaffMemberEntity } from '../../domain/entities/staff-member.entity.js';
import type { StaffAccessMetadata, StaffInvitationStatus } from '../ports/staff-onboarding.port.js';
import type {
  StaffBranchAssignment,
  StaffMemberWithRelations,
  StaffScheduleShift,
  StaffServiceAssignment,
  StaffWorkSchedule,
} from '../ports/staff-repository.port.js';

export type EnrichedStaffMember = StaffMemberEntity & {
  access?: StaffAccessMetadata | undefined;
  avatarUrl?: string | null | undefined;
  branchIds?: string[] | undefined;
  serviceIds?: string[] | undefined;
};

export type EnrichedStaffMemberDetails = StaffMemberWithRelations & {
  access?: StaffAccessMetadata | undefined;
  avatarUrl?: string | null | undefined;
};

/**
 * Shapes a staff member for an HTTP response.
 */
export interface StaffMemberResponse {
  id: string;
  businessId: string;
  businessMemberId: string;
  status: string;
  displayName: string;
  email: string | null;
  invitationStatus: StaffInvitationStatus;
  roleId: string | null;
  roleName: string | null;
  jobTitle: string | null;
  biography: string | null;
  avatarMediaId: string | null;
  avatarUrl: string | null;
  employmentType: string;
  hireDate: string | null;
  excludeFromAutoAssignment: boolean;
  languages: string[] | null;
  socialLinks: Record<string, string> | null;
  branchIds?: string[] | undefined;
  serviceIds?: string[] | undefined;
  createdAt: Date;
  updatedAt: Date;
}

export interface StaffMemberDetailsResponse extends StaffMemberResponse {
  branchAssignments: StaffBranchAssignment[];
  serviceAssignments: StaffServiceAssignment[];
  workSchedules: (StaffWorkSchedule & { shifts: StaffScheduleShift[] })[];
}

export function toStaffMemberResponse(staff: EnrichedStaffMember): StaffMemberResponse {
  return {
    id: staff.id,
    businessId: staff.businessId,
    businessMemberId: staff.businessMemberId,
    status: staff.status,
    displayName: staff.displayName,
    email: staff.access?.email ?? null,
    invitationStatus: staff.access?.invitationStatus ?? 'active',
    roleId: staff.access?.roleId ?? null,
    roleName: staff.access?.roleName ?? null,
    jobTitle: staff.jobTitle,
    biography: staff.biography,
    avatarMediaId: staff.avatarMediaId,
    avatarUrl: staff.avatarUrl ?? null,
    employmentType: staff.employmentType,
    hireDate: staff.hireDate,
    excludeFromAutoAssignment: staff.excludeFromAutoAssignment,
    languages: staff.languages,
    socialLinks: staff.socialLinks,
    branchIds: staff.branchIds,
    serviceIds: staff.serviceIds,
    createdAt: staff.createdAt,
    updatedAt: staff.updatedAt,
  };
}

export function toStaffMemberDetailsResponse(
  staff: EnrichedStaffMemberDetails,
): StaffMemberDetailsResponse {
  return {
    ...toStaffMemberResponse(staff),
    branchAssignments: staff.branchAssignments,
    serviceAssignments: staff.serviceAssignments,
    workSchedules: staff.workSchedules,
  };
}
