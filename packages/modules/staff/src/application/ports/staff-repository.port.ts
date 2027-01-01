import type { StaffMemberEntity } from '../../domain/entities/staff-member.entity.js';
import type { StaffPortfolioEntity } from '../../domain/entities/staff-portfolio.entity.js';

export interface AddStaffPortfolioItemData {
  mediaFileId: string;
  serviceId: string | null;
  caption: string | null;
  displayOrder: number;
}

export interface UpdateStaffPortfolioItemData {
  serviceId?: string | null | undefined;
  caption?: string | null | undefined;
  displayOrder?: number | undefined;
}

export interface CreateStaffMemberData {
  businessId: string;
  businessMemberId: string;
  displayName: string;
  jobTitle?: string | null | undefined;
  biography?: string | null | undefined;
  avatarMediaId?: string | null | undefined;
  employmentType?: 'full_time' | 'part_time' | 'contractor' | undefined;
  hireDate?: string | null | undefined;
  excludeFromAutoAssignment?: boolean | undefined;
  languages?: string[] | null | undefined;
  socialLinks?: Record<string, string> | null | undefined;
}

export interface UpdateStaffMemberData {
  displayName?: string | undefined;
  jobTitle?: string | null | undefined;
  biography?: string | null | undefined;
  avatarMediaId?: string | null | undefined;
  employmentType?: 'full_time' | 'part_time' | 'contractor' | undefined;
  hireDate?: string | null | undefined;
  excludeFromAutoAssignment?: boolean | undefined;
  languages?: string[] | null | undefined;
  socialLinks?: Record<string, string> | null | undefined;
  status?: 'active' | 'inactive' | 'terminated' | undefined;
}

export interface StaffBranchAssignment {
  id: string;
  businessId: string;
  staffMemberId: string;
  branchId: string;
  isPrimary: boolean;
  assignedAt: Date;
  unassignedAt: Date | null;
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

export interface StaffWorkSchedule {
  id: string;
  businessId: string;
  staffMemberId: string;
  branchId: string;
  recurrencePattern: 'weekly' | 'biweekly' | 'triweekly' | 'four_weekly';
  effectiveFrom: string;
  effectiveUntil: string | null;
}

export interface StaffScheduleShift {
  id: string;
  workScheduleId: string;
  dayOfWeek: number;
  startsAt: string;
  endsAt: string;
}

/** A staff member plus its related assignments, schedules and shifts. */
export interface StaffMemberWithRelations extends StaffMemberEntity {
  branchAssignments: StaffBranchAssignment[];
  serviceAssignments: StaffServiceAssignment[];
  workSchedules: (StaffWorkSchedule & { shifts: StaffScheduleShift[] })[];
}

export interface StaffBookingSnapshot {
  staffMemberId: string;
  serviceId: string;
  displayName: string;
  isActive: boolean;
  overridePrice: string | null;
  overrideDurationMinutes: number | null;
  isBookable: boolean;
}

export interface StaffScheduleCandidate {
  staffMemberId: string;
  overrideDurationMinutes: number | null;
  shifts: { startsAt: string; endsAt: string }[];
  timeOff: { startsAt: Date; endsAt: Date }[];
}

export interface StaffMembersFilter {
  status?: 'active' | 'inactive' | 'all' | undefined;
  branchId?: string | undefined;
}

export interface IStaffRepository {
  create(data: CreateStaffMemberData): Promise<StaffMemberEntity>;
  findById(businessId: string, staffMemberId: string): Promise<StaffMemberEntity | null>;
  findAnyByBusinessMemberId?(
    businessId: string,
    businessMemberId: string,
  ): Promise<StaffMemberEntity | null>;
  isStaffMemberActive(businessId: string, staffMemberId: string): Promise<boolean>;
  isStaffMemberActive(staffMemberId: string): Promise<boolean>;
  isStaffMemberActive(businessIdOrStaffId: string, maybeStaffMemberId?: string): Promise<boolean>;
  findAllByBusinessId(
    businessId: string,
    filter?: StaffMembersFilter,
  ): Promise<StaffMemberEntity[]>;
  getStaffAssignmentsSummary?(
    businessId: string,
  ): Promise<{ branchIdsByStaff: Map<string, string[]>; serviceIdsByStaff: Map<string, string[]> }>;
  update(
    businessId: string,
    staffMemberId: string,
    data: UpdateStaffMemberData,
  ): Promise<StaffMemberEntity | null>;
  deactivate(businessId: string, staffMemberId: string): Promise<boolean>;
  isWorkScheduleInBusinessAndBranch(
    businessId: string,
    branchId: string,
    workScheduleId: string,
  ): Promise<boolean>;
  hasStaffBranchAssignment(
    businessId: string,
    businessMemberId: string,
    branchId: string,
  ): Promise<boolean>;
  /**
   * Resolves the branches accessible to a non-owner business member within a tenant.
   *
   * Returns:
   * - `'ALL'` when the member has an active/non-terminated staff profile with NO explicit
   *   branch restrictions recorded in `staff_branch_assignments`.
   * - An ordered array of `branchId`s (`isPrimary` first) when explicit branch assignments exist.
   * - `[]` when the member has no active/non-terminated staff profile in the business.
   */
  getAccessibleBranchIdsForMember(
    businessId: string,
    businessMemberId: string,
  ): Promise<'ALL' | string[]>;
  /**
   * Whether an ACTIVE staff profile is currently assigned to a branch.
   *
   * Deliberately a separate method from `hasStaffBranchAssignment` rather than a rename, because
   * the two callers arrive holding DIFFERENT identifiers: the RBAC branch-context middleware knows
   * the logged-in member (`business_members.id`), while the appointment booking guard only holds
   * the staff profile id taken from the booking segments (`staff_members.id`). Both are plain
   * `string` to TypeScript, so nothing but the method name distinguishes them — which is exactly
   * how one identifier came to be passed where the other was expected, type-checking cleanly while
   * silently answering `false` for every row.
   */

  //TODO : What the fuck is this even mean
  isStaffMemberAssignedToBranch(
    businessId: string,
    staffMemberId: string,
    branchId: string,
  ): Promise<boolean>;
  assignToBranch(
    businessId: string,
    staffMemberId: string,
    branchId: string,
    isPrimary?: boolean,
  ): Promise<StaffBranchAssignment>;
  unassignFromBranch(businessId: string, staffMemberId: string, branchId: string): Promise<boolean>;
  getBranchAssignments(businessId: string, staffMemberId: string): Promise<StaffBranchAssignment[]>;
  assignService(
    businessId: string,
    staffMemberId: string,
    serviceId: string,
    data?: {
      overridePrice?: string | null | undefined;
      overrideDurationMinutes?: number | null | undefined;
      isBookable?: boolean | undefined;
    },
  ): Promise<StaffServiceAssignment>;
  unassignService(businessId: string, staffMemberId: string, serviceId: string): Promise<boolean>;
  getServiceAssignments(
    businessId: string,
    staffMemberId: string,
  ): Promise<StaffServiceAssignment[]>;
  createWorkSchedule(
    businessId: string,
    staffMemberId: string,
    branchId: string,
    data: {
      recurrencePattern: 'weekly' | 'biweekly' | 'triweekly' | 'four_weekly';
      effectiveFrom: string;
      effectiveUntil?: string | null | undefined;
    },
  ): Promise<StaffWorkSchedule>;
  addShiftToSchedule(
    workScheduleId: string,
    data: { dayOfWeek: number; startsAt: string; endsAt: string },
  ): Promise<StaffScheduleShift>;
  getWorkSchedules(
    businessId: string,
    staffMemberId: string,
    branchId?: string,
  ): Promise<(StaffWorkSchedule & { shifts: StaffScheduleShift[] })[]>;
  getStaffBookingSnapshots(
    businessId: string,
    requests: { staffMemberId: string; serviceId: string }[],
  ): Promise<StaffBookingSnapshot[]>;
  getStaffAvailabilitySchedule(
    businessId: string,
    criteria: {
      branchId: string;
      serviceId: string;
      date: string;
      dayOfWeek: number;
      staffMemberId?: string;
      dayStartUtc?: Date;
      dayEndUtc?: Date;
    },
  ): Promise<StaffScheduleCandidate[]>;
  listPortfolio(businessId: string, staffMemberId: string): Promise<StaffPortfolioEntity[]>;
  countPortfolio(businessId: string, staffMemberId: string): Promise<number>;
  addPortfolioItem(
    businessId: string,
    staffMemberId: string,
    input: AddStaffPortfolioItemData,
  ): Promise<StaffPortfolioEntity>;
  updatePortfolioItem(
    businessId: string,
    staffMemberId: string,
    mediaFileId: string,
    input: UpdateStaffPortfolioItemData,
  ): Promise<StaffPortfolioEntity | null>;
  removePortfolioItem(
    businessId: string,
    staffMemberId: string,
    mediaFileId: string,
  ): Promise<boolean>;
}
