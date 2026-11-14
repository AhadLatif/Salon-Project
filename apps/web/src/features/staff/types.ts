export type StaffInvitationStatus = 'active' | 'invited' | 'schedule_only';

export interface StaffMember {
  id: string;
  businessId: string;
  businessMemberId: string;
  displayName: string;
  email?: string | null;
  invitationStatus?: StaffInvitationStatus;
  roleId?: string | null;
  roleName?: string | null;
  jobTitle: string | null;
  biography: string | null;
  avatarMediaId: string | null;
  employmentType: 'full_time' | 'part_time' | 'contractor';
  hireDate: string | null;
  excludeFromAutoAssignment: boolean;
  languages: string[] | null;
  socialLinks: Record<string, string> | null;
  status: 'active' | 'inactive' | 'terminated';
  createdAt: string;
  updatedAt: string;
}

export interface StaffBranchAssignment {
  id: string;
  businessId: string;
  staffMemberId: string;
  branchId: string;
  isPrimary: boolean;
  assignedAt: string;
  unassignedAt: string | null;
}

export interface StaffServiceAssignment {
  id: string;
  businessId: string;
  serviceId: string;
  staffMemberId: string;
  overridePrice: string | null;
  overrideDurationMinutes: number | null;
  isBookable: boolean;
}

export interface StaffScheduleShift {
  id: string;
  workScheduleId: string;
  dayOfWeek: number;
  startsAt: string;
  endsAt: string;
}

export interface StaffWorkSchedule {
  id: string;
  businessId: string;
  staffMemberId: string;
  branchId?: string;
  recurrencePattern: 'weekly' | 'biweekly' | 'triweekly' | 'four_weekly';
  effectiveFrom: string;
  effectiveUntil: string | null;
  shifts?: StaffScheduleShift[];
}

export interface StaffMemberDetail extends StaffMember {
  branchAssignments?: StaffBranchAssignment[];
  serviceAssignments?: StaffServiceAssignment[];
  workSchedules?: StaffWorkSchedule[];
}

export interface CreateStaffMemberInput {
  businessMemberId?: string;
  email?: string | null;
  roleId?: string | null;
  displayName: string;
  firstName?: string;
  lastName?: string;
  jobTitle?: string | null;
  biography?: string | null;
  avatarMediaId?: string | null;
  employmentType?: 'full_time' | 'part_time' | 'contractor';
  hireDate?: string | null;
  excludeFromAutoAssignment?: boolean;
  languages?: string[] | null;
  socialLinks?: Record<string, string> | null;
}

export interface UpdateStaffMemberInput {
  displayName?: string;
  email?: string | null;
  roleId?: string | null;
  jobTitle?: string | null;
  biography?: string | null;
  avatarMediaId?: string | null;
  employmentType?: 'full_time' | 'part_time' | 'contractor';
  hireDate?: string | null;
  excludeFromAutoAssignment?: boolean;
  languages?: string[] | null;
  socialLinks?: Record<string, string> | null;
  status?: 'active' | 'inactive' | 'terminated';
}

export interface AssignServiceInput {
  serviceId: string;
  overridePrice?: string | null;
  overrideDurationMinutes?: number | null;
  isBookable?: boolean;
}

export interface AssignBranchInput {
  branchId: string;
  isPrimary?: boolean;
}

export interface CreateStaffWorkScheduleInput {
  recurrencePattern: 'weekly' | 'biweekly' | 'triweekly' | 'four_weekly';
  branchId: string;
  effectiveFrom: string;
  effectiveUntil?: string | null;
}

export interface AddShiftInput {
  dayOfWeek: number;
  startsAt: string;
  endsAt: string;
}

export interface ResendInvitationResult {
  email: string;
  expiresAt: string;
}

export type DetailTab = 'overview' | 'personal' | 'workspace' | 'pay';
