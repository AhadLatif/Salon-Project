import {
  type db,
  staffBranchAssignments,
  staffMembers,
  staffPortfolio,
  staffScheduleShifts,
  staffServices,
  staffTimeOff,
  staffWorkSchedules,
} from '@salon/database';
import { ConflictError, handleUniqueConstraint, ValidationError } from '@salon/shared';
import { and, asc, desc, eq, inArray, isNull, lte, ne, sql } from 'drizzle-orm';
import type {
  AddStaffPortfolioItemData,
  CreateStaffMemberData,
  IStaffRepository,
  StaffBookingSnapshot,
  StaffBranchAssignment,
  StaffMembersFilter,
  StaffScheduleCandidate,
  StaffScheduleShift,
  StaffServiceAssignment,
  StaffWorkSchedule,
  UpdateStaffMemberData,
  UpdateStaffPortfolioItemData,
} from '../../application/ports/staff-repository.port.js';
import type { StaffMemberEntity } from '../../domain/entities/staff-member.entity.js';
import type { StaffPortfolioEntity } from '../../domain/entities/staff-portfolio.entity.js';
import { assertValidStaffMember } from '../../domain/policies/staff-member.policy.js';
import { isScheduleActiveOnDate } from '../../domain/services/schedule-recurrence.js';

/**
 * Safely parses the `languages` jsonb column into a string array.
 * Filters out non-string entries so unexpected database values don't break profile screens.
 */
function toLanguages(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((entry): entry is string => typeof entry === 'string');
}

/**
 * Safely parses the `social_links` jsonb column into key-value string pairs.
 * Drops non-string entries to ensure only valid links are passed to the frontend.
 */
function toSocialLinks(value: unknown): Record<string, string> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;

  const links: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === 'string') links[key] = entry;
  }

  return links;
}

export class StaffRepository implements IStaffRepository {
  constructor(private readonly database: typeof db) {}

  private toDomainEntity(row: typeof staffMembers.$inferSelect): StaffMemberEntity {
    const staff: StaffMemberEntity = {
      id: row.id,
      businessId: row.businessId,
      businessMemberId: row.businessMemberId,
      status: row.status,
      displayName: row.displayName,
      jobTitle: row.jobTitle,
      biography: row.biography,
      avatarMediaId: row.avatarMediaId,
      employmentType: row.employmentType,
      hireDate: row.hireDate,
      excludeFromAutoAssignment: row.excludeFromAutoAssignment,
      languages: toLanguages(row.languages),
      socialLinks: toSocialLinks(row.socialLinks),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };

    // Enforce domain policy invariants
    assertValidStaffMember(staff);

    return staff;
  }

  /**
   * Maps a raw `staff_branch_assignments` row to the domain-facing assignment shape.
   * Centralizes the mapping so the CAS branches in `assignToBranch` don't each
   * hand-roll the same object literal (which was a source of drift).
   */
  private toAssignment(row: typeof staffBranchAssignments.$inferSelect): StaffBranchAssignment {
    return {
      id: row.id,
      businessId: row.businessId,
      staffMemberId: row.staffMemberId,
      branchId: row.branchId,
      isPrimary: row.isPrimary,
      assignedAt: row.assignedAt,
      unassignedAt: row.unassignedAt,
    };
  }

  async create(data: CreateStaffMemberData): Promise<StaffMemberEntity> {
    try {
      const [newStaff] = await this.database
        .insert(staffMembers)
        .values({
          businessId: data.businessId,
          businessMemberId: data.businessMemberId,
          displayName: data.displayName,
          jobTitle: data.jobTitle ?? null,
          biography: data.biography ?? null,
          avatarMediaId: data.avatarMediaId ?? null,
          employmentType: data.employmentType ?? 'full_time',
          hireDate: data.hireDate ?? null,
          excludeFromAutoAssignment: data.excludeFromAutoAssignment ?? false,
          languages: data.languages ?? null,
          socialLinks: data.socialLinks ?? null,
        })
        .returning();

      if (!newStaff) {
        throw new Error('Failed to insert staff member record.');
      }

      return this.toDomainEntity(newStaff);
    } catch (error: unknown) {
      handleUniqueConstraint(error, {
        uq_staff_business_member: 'This business member already has a staff profile.',
        staff_members_business_member_id_unique:
          'This business member already has a staff profile.',
        business_member: 'This business member already has a staff profile.',
      });
    }
  }

  async findAnyByBusinessMemberId(
    businessId: string,
    businessMemberId: string,
  ): Promise<StaffMemberEntity | null> {
    const row = await this.database.query.staffMembers.findFirst({
      where: and(
        eq(staffMembers.businessId, businessId),
        eq(staffMembers.businessMemberId, businessMemberId),
      ),
    });

    if (!row) return null;

    return this.toDomainEntity(row);
  }

  async findById(businessId: string, staffMemberId: string): Promise<StaffMemberEntity | null> {
    const row = await this.database.query.staffMembers.findFirst({
      where: and(
        eq(staffMembers.id, staffMemberId),
        eq(staffMembers.businessId, businessId),
        ne(staffMembers.status, 'terminated'),
      ),
    });

    if (!row) return null;

    return this.toDomainEntity(row);
  }

  async isStaffMemberActive(businessId: string, staffMemberId: string): Promise<boolean>;
  async isStaffMemberActive(staffMemberId: string): Promise<boolean>;
  async isStaffMemberActive(
    businessIdOrStaffId: string,
    maybeStaffMemberId?: string,
  ): Promise<boolean> {
    const businessId = maybeStaffMemberId ? businessIdOrStaffId : undefined;
    const staffMemberId = maybeStaffMemberId ?? businessIdOrStaffId;

    const conditions = [eq(staffMembers.id, staffMemberId), eq(staffMembers.status, 'active')];
    if (businessId) {
      conditions.push(eq(staffMembers.businessId, businessId));
    }

    const [staff] = await this.database
      .select({ id: staffMembers.id })
      .from(staffMembers)
      .where(and(...conditions))
      .limit(1);

    return Boolean(staff);
  }

  async findAllByBusinessId(
    businessId: string,
    filter?: StaffMembersFilter,
  ): Promise<StaffMemberEntity[]> {
    const conditions = [eq(staffMembers.businessId, businessId)];

    if (filter?.status === 'active') {
      conditions.push(eq(staffMembers.status, 'active'));
    } else if (filter?.status === 'inactive') {
      conditions.push(eq(staffMembers.status, 'inactive'));
    } else {
      // Default / 'all': return all non-terminated staff
      conditions.push(ne(staffMembers.status, 'terminated'));
    }

    const rows = await this.database.query.staffMembers.findMany({
      where: and(...conditions),
      orderBy: (s, { asc }) => [asc(s.displayName)],
    });

    if (!filter?.branchId || rows.length === 0) {
      return rows.map((row) => this.toDomainEntity(row));
    }

    const activeBranchRows = await this.database
      .select({
        staffMemberId: staffBranchAssignments.staffMemberId,
        branchId: staffBranchAssignments.branchId,
      })
      .from(staffBranchAssignments)
      .where(
        and(
          eq(staffBranchAssignments.businessId, businessId),
          isNull(staffBranchAssignments.unassignedAt),
        ),
      );

    const branchesByStaff = new Map<string, Set<string>>();
    for (const row of activeBranchRows) {
      const set = branchesByStaff.get(row.staffMemberId) ?? new Set<string>();
      set.add(row.branchId);
      branchesByStaff.set(row.staffMemberId, set);
    }

    const targetBranchId = filter.branchId;
    return rows
      .filter((row) => {
        const assignedBranches = branchesByStaff.get(row.id);
        // Consistent with isBusinessMemberAssignedToBranch: if no explicit branch restrictions
        // are recorded for this staff member, they are available across the business's branches.
        if (!assignedBranches || assignedBranches.size === 0) {
          return true;
        }
        return assignedBranches.has(targetBranchId);
      })
      .map((row) => this.toDomainEntity(row));
  }

  async getStaffAssignmentsSummary(businessId: string): Promise<{
    branchIdsByStaff: Map<string, string[]>;
    serviceIdsByStaff: Map<string, string[]>;
  }> {
    const [branchRows, serviceRows] = await Promise.all([
      this.database
        .select({
          staffMemberId: staffBranchAssignments.staffMemberId,
          branchId: staffBranchAssignments.branchId,
        })
        .from(staffBranchAssignments)
        .where(
          and(
            eq(staffBranchAssignments.businessId, businessId),
            isNull(staffBranchAssignments.unassignedAt),
          ),
        ),
      this.database
        .select({
          staffMemberId: staffServices.staffMemberId,
          serviceId: staffServices.serviceId,
        })
        .from(staffServices)
        .where(and(eq(staffServices.businessId, businessId), eq(staffServices.isBookable, true))),
    ]);

    const branchIdsByStaff = new Map<string, string[]>();
    for (const r of branchRows) {
      const list = branchIdsByStaff.get(r.staffMemberId) ?? [];
      list.push(r.branchId);
      branchIdsByStaff.set(r.staffMemberId, list);
    }

    const serviceIdsByStaff = new Map<string, string[]>();
    for (const r of serviceRows) {
      const list = serviceIdsByStaff.get(r.staffMemberId) ?? [];
      list.push(r.serviceId);
      serviceIdsByStaff.set(r.staffMemberId, list);
    }

    return { branchIdsByStaff, serviceIdsByStaff };
  }

  async update(
    businessId: string,
    staffMemberId: string,
    data: UpdateStaffMemberData,
  ): Promise<StaffMemberEntity | null> {
    const [updated] = await this.database
      .update(staffMembers)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(and(eq(staffMembers.id, staffMemberId), eq(staffMembers.businessId, businessId)))
      .returning();

    if (!updated) return null;

    return this.toDomainEntity(updated);
  }

  /**
   * Archives a staff member by setting status to 'inactive' and disabling auto calendar bookings.
   * Preserves historical appointments and financial records (Fresha standard).
   */
  async deactivate(businessId: string, staffMemberId: string): Promise<boolean> {
    const [deactivated] = await this.database
      .update(staffMembers)
      .set({
        status: 'inactive',
        excludeFromAutoAssignment: true,
        updatedAt: new Date(),
      })
      .where(and(eq(staffMembers.id, staffMemberId), eq(staffMembers.businessId, businessId)))
      .returning({ id: staffMembers.id });

    return Boolean(deactivated);
  }

  /**
   * Checks whether a business member has an active (non-terminated) staff profile
   * that is actively assigned to the given branch.
   * Used for cross-module RBAC branch-level access control.
   */
  async hasStaffBranchAssignment(
    businessId: string,
    businessMemberId: string,
    branchId: string,
  ): Promise<boolean> {
    const [staff] = await this.database
      .select({ id: staffMembers.id })
      .from(staffMembers)
      .where(
        and(
          eq(staffMembers.businessId, businessId),
          eq(staffMembers.businessMemberId, businessMemberId),
          ne(staffMembers.status, 'terminated'),
        ),
      )
      .limit(1);

    if (!staff) return false;

    // Check if staff has any explicit active branch assignments
    const [anyAssignment] = await this.database
      .select({ id: staffBranchAssignments.id })
      .from(staffBranchAssignments)
      .where(
        and(
          eq(staffBranchAssignments.businessId, businessId),
          eq(staffBranchAssignments.staffMemberId, staff.id),
          isNull(staffBranchAssignments.unassignedAt),
        ),
      )
      .limit(1);

    // If no explicit branch restrictions are recorded for this staff member,
    // they are not locked out of the salon's branch operations.
    if (!anyAssignment) {
      return true;
    }

    return await this.isStaffMemberAssignedToBranch(businessId, staff.id, branchId);
  }

  async getAccessibleBranchIdsForMember(
    businessId: string,
    businessMemberId: string,
  ): Promise<'ALL' | string[]> {
    const [staff] = await this.database
      .select({ id: staffMembers.id })
      .from(staffMembers)
      .where(
        and(
          eq(staffMembers.businessId, businessId),
          eq(staffMembers.businessMemberId, businessMemberId),
          ne(staffMembers.status, 'terminated'),
        ),
      )
      .limit(1);

    if (!staff) {
      return [];
    }

    const assignments = await this.database
      .select({ branchId: staffBranchAssignments.branchId })
      .from(staffBranchAssignments)
      .where(
        and(
          eq(staffBranchAssignments.businessId, businessId),
          eq(staffBranchAssignments.staffMemberId, staff.id),
          isNull(staffBranchAssignments.unassignedAt),
        ),
      )
      .orderBy(desc(staffBranchAssignments.isPrimary), asc(staffBranchAssignments.assignedAt));

    if (assignments.length === 0) {
      return 'ALL';
    }

    return assignments.map((a) => a.branchId);
  }

  /**
   * Single-query primitive keyed on the identifier the assignments table actually stores.
   *
   * Replaces the previous two round-trips (resolve profile, then look up the assignment) for the
   * booking path, where this runs once per segment inside the availability guard.
   *
   * The `businessId` condition is repeated on purpose even though the joined staff profile is
   * already tenant-scoped: it lets the `idx_staff_branch_assignments_business`-style indexes do
   * the narrowing instead of relying on the join alone.
   */
  async isStaffMemberAssignedToBranch(
    businessId: string,
    staffMemberId: string,
    branchId: string,
  ): Promise<boolean> {
    const [assignment] = await this.database
      .select({ id: staffBranchAssignments.id })
      .from(staffBranchAssignments)
      .innerJoin(staffMembers, eq(staffMembers.id, staffBranchAssignments.staffMemberId))
      .where(
        and(
          eq(staffBranchAssignments.businessId, businessId),
          eq(staffBranchAssignments.staffMemberId, staffMemberId),
          eq(staffBranchAssignments.branchId, branchId),
          isNull(staffBranchAssignments.unassignedAt),
          // A terminated profile must not stay bookable even if its assignment row survives.
          ne(staffMembers.status, 'terminated'),
        ),
      )
      .limit(1);

    if (assignment) {
      return true;
    }

    // Check if this staff member has any explicit active branch restrictions in the business.
    const [anyAssignment] = await this.database
      .select({ id: staffBranchAssignments.id })
      .from(staffBranchAssignments)
      .where(
        and(
          eq(staffBranchAssignments.businessId, businessId),
          eq(staffBranchAssignments.staffMemberId, staffMemberId),
          isNull(staffBranchAssignments.unassignedAt),
        ),
      )
      .limit(1);

    if (anyAssignment) {
      return false;
    }

    // Consistent with isBusinessMemberAssignedToBranch: if no explicit branch restrictions
    // are recorded, verify the staff member exists in this business and is not terminated.
    const [staff] = await this.database
      .select({ id: staffMembers.id })
      .from(staffMembers)
      .where(
        and(
          eq(staffMembers.id, staffMemberId),
          eq(staffMembers.businessId, businessId),
          ne(staffMembers.status, 'terminated'),
        ),
      )
      .limit(1);

    return Boolean(staff);
  }

  async isWorkScheduleInBusinessAndBranch(
    businessId: string,
    branchId: string,
    workScheduleId: string,
  ): Promise<boolean> {
    const schedule = await this.database.query.staffWorkSchedules.findFirst({
      where: and(
        eq(staffWorkSchedules.id, workScheduleId),
        eq(staffWorkSchedules.businessId, businessId),
        eq(staffWorkSchedules.branchId, branchId),
      ),
      columns: { id: true },
    });
    return Boolean(schedule);
  }

  // --- Branch Assignments ---

  async assignToBranch(
    businessId: string,
    staffMemberId: string,
    branchId: string,
    isPrimary = false,
  ): Promise<StaffBranchAssignment> {
    return this.database.transaction(async (tx) => {
      // ARCHITECTURE: Compare-And-Swap (CAS) Concurrency Guard
      // If setting a new primary branch, we must atomically clear the existing one.
      // We read the existing primary branch ID, then issue an UPDATE targeting THAT exact ID
      // and asserting `isPrimary = true`. If the update fails (0 rows), another request modified it first.
      if (isPrimary) {
        const currentPrimary = await tx.query.staffBranchAssignments.findFirst({
          where: and(
            eq(staffBranchAssignments.businessId, businessId),
            eq(staffBranchAssignments.staffMemberId, staffMemberId),
            eq(staffBranchAssignments.isPrimary, true),
            isNull(staffBranchAssignments.unassignedAt),
          ),
          columns: { id: true, branchId: true },
        });

        if (currentPrimary) {
          if (currentPrimary.branchId === branchId) {
            throw new ConflictError('Staff member is already assigned to this branch.');
          }

          const [updated] = await tx
            .update(staffBranchAssignments)
            .set({ isPrimary: false })
            .where(
              and(
                eq(staffBranchAssignments.id, currentPrimary.id),
                eq(staffBranchAssignments.isPrimary, true),
              ),
            )
            .returning({ id: staffBranchAssignments.id });

          if (!updated) {
            throw new Error('Concurrent modification detected: Primary branch state changed.');
          }
        }
      }

      // Check for existing assignment
      const existing = await tx.query.staffBranchAssignments.findFirst({
        where: and(
          eq(staffBranchAssignments.businessId, businessId),
          eq(staffBranchAssignments.staffMemberId, staffMemberId),
          eq(staffBranchAssignments.branchId, branchId),
        ),
      });

      if (existing) {
        // Active assignment: either promote it to primary, or reject the duplicate.
        if (existing.unassignedAt === null) {
          if (isPrimary && !existing.isPrimary) {
            const [promoted] = await tx
              .update(staffBranchAssignments)
              .set({ isPrimary: true })
              .where(
                and(
                  eq(staffBranchAssignments.id, existing.id),
                  isNull(staffBranchAssignments.unassignedAt),
                ),
              )
              .returning();

            if (!promoted) {
              throw new Error('Concurrent modification detected: Assignment state changed.');
            }

            return this.toAssignment(promoted);
          }

          throw new ConflictError('Staff member is already assigned to this branch.');
        }

        // ARCHITECTURE: Historical Reactivation & State Integrity
        // Instead of duplicating records (which could violate constraints or clutter data),
        // we reactivate the historical assignment using CAS. We assert against `unassignedAt`
        // to guarantee we only reactivate the exact state we just read.
        const [reactivated] = await tx
          .update(staffBranchAssignments)
          .set({ isPrimary, unassignedAt: null, assignedAt: new Date() })
          .where(
            and(
              eq(staffBranchAssignments.id, existing.id),
              // Compare-and-swap condition
              eq(staffBranchAssignments.unassignedAt, existing.unassignedAt),
            ),
          )
          .returning();

        if (!reactivated) {
          throw new Error('Concurrent modification detected: Assignment state changed.');
        }

        return this.toAssignment(reactivated);
      }

      const [inserted] = await tx
        .insert(staffBranchAssignments)
        .values({
          businessId,
          staffMemberId,
          branchId,
          isPrimary,
          assignedAt: new Date(),
          unassignedAt: null,
        })
        .returning();

      if (!inserted) {
        throw new Error('Failed to create branch assignment.');
      }

      return this.toAssignment(inserted);
    });
  }

  /**
   * Soft-unassigns a branch by timestamping `unassignedAt`.
   * Preserves historical assignment data for auditing rather than deleting the row.
   */
  async unassignFromBranch(
    businessId: string,
    staffMemberId: string,
    branchId: string,
  ): Promise<boolean> {
    const [updated] = await this.database
      .update(staffBranchAssignments)
      .set({ unassignedAt: new Date() })
      .where(
        and(
          eq(staffBranchAssignments.businessId, businessId),
          eq(staffBranchAssignments.staffMemberId, staffMemberId),
          eq(staffBranchAssignments.branchId, branchId),
          isNull(staffBranchAssignments.unassignedAt),
        ),
      )
      .returning({ id: staffBranchAssignments.id });

    return Boolean(updated);
  }

  async getBranchAssignments(
    businessId: string,
    staffMemberId: string,
  ): Promise<StaffBranchAssignment[]> {
    const rows = await this.database.query.staffBranchAssignments.findMany({
      where: and(
        eq(staffBranchAssignments.businessId, businessId),
        eq(staffBranchAssignments.staffMemberId, staffMemberId),
        isNull(staffBranchAssignments.unassignedAt),
      ),
    });

    return rows.map((r) => ({
      id: r.id,
      businessId: r.businessId,
      staffMemberId: r.staffMemberId,
      branchId: r.branchId,
      isPrimary: r.isPrimary,
      assignedAt: r.assignedAt,
      unassignedAt: r.unassignedAt,
    }));
  }

  // --- Service Assignments (staff_services) ---

  /**
   * Grants a staff member permission to perform a specific service.
   * Includes optional overrides (price, duration) unique to this specific staff member.
   * Duplicate assignments will result in a ConflictError.
   */
  async assignService(
    businessId: string,
    staffMemberId: string,
    serviceId: string,
    data?: {
      overridePrice?: string | null;
      overrideDurationMinutes?: number | null;
      isBookable?: boolean;
    },
  ): Promise<StaffServiceAssignment> {
    const [assignment] = await this.database
      .insert(staffServices)
      .values({
        businessId,
        staffMemberId,
        serviceId,
        overridePrice: data?.overridePrice ?? null,
        overrideDurationMinutes: data?.overrideDurationMinutes ?? null,
        isBookable: data?.isBookable ?? true,
      })
      .onConflictDoNothing({
        target: [staffServices.staffMemberId, staffServices.serviceId],
      })
      .returning();

    if (!assignment) {
      throw new ConflictError('This service is already assigned to the staff member.');
    }

    return {
      id: assignment.id,
      businessId: assignment.businessId,
      serviceId: assignment.serviceId,
      staffMemberId: assignment.staffMemberId,
      overridePrice: assignment.overridePrice,
      overrideDurationMinutes: assignment.overrideDurationMinutes,
      isBookable: assignment.isBookable,
    };
  }

  async unassignService(
    businessId: string,
    staffMemberId: string,
    serviceId: string,
  ): Promise<boolean> {
    const [deleted] = await this.database
      .delete(staffServices)
      .where(
        and(
          eq(staffServices.businessId, businessId),
          eq(staffServices.staffMemberId, staffMemberId),
          eq(staffServices.serviceId, serviceId),
        ),
      )
      .returning({ id: staffServices.id });

    return Boolean(deleted);
  }

  async getServiceAssignments(
    businessId: string,
    staffMemberId: string,
  ): Promise<StaffServiceAssignment[]> {
    const rows = await this.database.query.staffServices.findMany({
      where: and(
        eq(staffServices.businessId, businessId),
        eq(staffServices.staffMemberId, staffMemberId),
      ),
    });

    return rows.map((r) => ({
      id: r.id,
      businessId: r.businessId,
      serviceId: r.serviceId,
      staffMemberId: r.staffMemberId,
      overridePrice: r.overridePrice,
      overrideDurationMinutes: r.overrideDurationMinutes,
      isBookable: r.isBookable,
    }));
  }

  // --- Work Schedules & Shifts ---

  async createWorkSchedule(
    businessId: string,
    staffMemberId: string,
    branchId: string,
    data: {
      recurrencePattern: 'weekly' | 'biweekly' | 'triweekly' | 'four_weekly';
      effectiveFrom: string;
      effectiveUntil?: string | null;
    },
  ): Promise<StaffWorkSchedule> {
    return this.database.transaction(async (tx) => {
      // Retrieve any existing active schedule for this staff member at this branch
      const currentActive = await tx.query.staffWorkSchedules.findFirst({
        where: and(
          eq(staffWorkSchedules.businessId, businessId),
          eq(staffWorkSchedules.staffMemberId, staffMemberId),
          eq(staffWorkSchedules.branchId, branchId),
          isNull(staffWorkSchedules.effectiveUntil),
        ),
        columns: { id: true, effectiveFrom: true },
      });

      if (currentActive) {
        if (new Date(data.effectiveFrom) < new Date(currentActive.effectiveFrom)) {
          throw new ValidationError(
            'New schedule effectiveFrom cannot precede the current active schedule effectiveFrom',
            {
              effectiveFrom: 'Must be strictly after or equal to the current schedule start date',
            },
          );
        }
        // ARCHITECTURE: Schedule Replacement Atomic Transition
        // A staff member can only have ONE open-ended schedule per branch. To safely transition,
        // we use CAS to target the currently open schedule (`isNull(effectiveUntil)`).
        // By setting the new schedule's `effectiveFrom` as its end date, we mathematically
        // guarantee contiguous schedules without race conditions yielding multiple active records.
        const [updated] = await tx
          .update(staffWorkSchedules)
          .set({ effectiveUntil: data.effectiveFrom })
          .where(
            and(
              eq(staffWorkSchedules.id, currentActive.id),
              isNull(staffWorkSchedules.effectiveUntil),
            ),
          )
          .returning({ id: staffWorkSchedules.id });

        if (!updated) {
          throw new Error('Concurrent modification detected: Active schedule state changed.');
        }
      }

      const [schedule] = await tx
        .insert(staffWorkSchedules)
        .values({
          businessId,
          staffMemberId,
          branchId,
          recurrencePattern: data.recurrencePattern,
          effectiveFrom: data.effectiveFrom,
          effectiveUntil: data.effectiveUntil ?? null,
        })
        .returning();

      if (!schedule) {
        throw new Error('Failed to insert work schedule.');
      }

      return {
        id: schedule.id,
        businessId: schedule.businessId,
        staffMemberId: schedule.staffMemberId,
        branchId: schedule.branchId,
        recurrencePattern: schedule.recurrencePattern,
        effectiveFrom: schedule.effectiveFrom,
        effectiveUntil: schedule.effectiveUntil,
      };
    });
  }

  async addShiftToSchedule(
    workScheduleId: string,
    data: { dayOfWeek: number; startsAt: string; endsAt: string },
  ): Promise<StaffScheduleShift> {
    const [shift] = await this.database
      .insert(staffScheduleShifts)
      .values({
        workScheduleId,
        dayOfWeek: data.dayOfWeek,
        startsAt: data.startsAt,
        endsAt: data.endsAt,
      })
      .returning();

    if (!shift) {
      throw new Error('Failed to insert schedule shift.');
    }

    return {
      id: shift.id,
      workScheduleId: shift.workScheduleId,
      dayOfWeek: shift.dayOfWeek,
      startsAt: shift.startsAt,
      endsAt: shift.endsAt,
    };
  }

  async getWorkSchedules(
    businessId: string,
    staffMemberId: string,
    branchId?: string,
  ): Promise<(StaffWorkSchedule & { shifts: StaffScheduleShift[] })[]> {
    const schedules = await this.database.query.staffWorkSchedules.findMany({
      where: and(
        eq(staffWorkSchedules.businessId, businessId),
        eq(staffWorkSchedules.staffMemberId, staffMemberId),
        branchId ? eq(staffWorkSchedules.branchId, branchId) : undefined,
      ),
      with: {
        shifts: true,
      },
    });

    return schedules.map((s) => ({
      id: s.id,
      businessId: s.businessId,
      staffMemberId: s.staffMemberId,
      branchId: s.branchId,
      recurrencePattern: s.recurrencePattern,
      effectiveFrom: s.effectiveFrom,
      effectiveUntil: s.effectiveUntil,
      shifts: s.shifts.map((sh) => ({
        id: sh.id,
        workScheduleId: sh.workScheduleId,
        dayOfWeek: sh.dayOfWeek,
        startsAt: sh.startsAt,
        endsAt: sh.endsAt,
      })),
    }));
  }

  async getStaffBookingSnapshots(
    businessId: string,
    requests: { staffMemberId: string; serviceId: string }[],
  ): Promise<StaffBookingSnapshot[]> {
    if (requests.length === 0) return [];
    const staffIds = Array.from(new Set(requests.map((r) => r.staffMemberId)));
    const serviceIds = Array.from(new Set(requests.map((r) => r.serviceId)));
    const staffRows = await this.database.query.staffMembers.findMany({
      where: and(inArray(staffMembers.id, staffIds), eq(staffMembers.businessId, businessId)),
    });
    const staffMap = new Map(
      staffRows.map((s) => [s.id, { displayName: s.displayName, isActive: s.status === 'active' }]),
    );

    const serviceAssignments = await this.database.query.staffServices.findMany({
      where: eq(staffServices.businessId, businessId),
    });
    const assignmentMap = new Map<string, (typeof serviceAssignments)[0]>();
    const staffWithAnyServiceRows = new Set<string>();
    const servicesWithAnyStaffRows = new Set<string>();
    for (const a of serviceAssignments) {
      if (staffIds.includes(a.staffMemberId) || serviceIds.includes(a.serviceId)) {
        assignmentMap.set(`${a.staffMemberId}:${a.serviceId}`, a);
      }
      staffWithAnyServiceRows.add(a.staffMemberId);
      servicesWithAnyStaffRows.add(a.serviceId);
    }

    const snapshots: StaffBookingSnapshot[] = [];
    for (const req of requests) {
      const staff = staffMap.get(req.staffMemberId);
      if (!staff) {
        // Unknown or cross-tenant staff ID: fail closed, return no snapshot
        continue;
      }
      const assignment = assignmentMap.get(`${req.staffMemberId}:${req.serviceId}`);
      // If neither the staff member nor the service has restricted this pairing via explicit
      // staff_services rows (i.e. one of them has 0 rows in staff_services across the business),
      // allow the active staff member to perform the service with catalog default pricing/duration.
      const isUnscopedPairing =
        !staffWithAnyServiceRows.has(req.staffMemberId) ||
        !servicesWithAnyStaffRows.has(req.serviceId);
      snapshots.push({
        staffMemberId: req.staffMemberId,
        serviceId: req.serviceId,
        displayName: staff.displayName,
        isActive: staff.isActive,
        overridePrice: assignment?.overridePrice ?? null,
        overrideDurationMinutes: assignment?.overrideDurationMinutes ?? null,
        isBookable: assignment ? assignment.isBookable : isUnscopedPairing && staff.isActive,
      });
    }
    return snapshots;
  }

  async getStaffAvailabilitySchedule(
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
  ): Promise<StaffScheduleCandidate[]> {
    let candidateStaffIds: string[] = [];

    if (criteria.staffMemberId) {
      const member = await this.database.query.staffMembers.findFirst({
        where: and(
          eq(staffMembers.id, criteria.staffMemberId),
          eq(staffMembers.businessId, businessId),
          eq(staffMembers.status, 'active'),
        ),
      });
      if (!member) return [];

      const assignment = await this.database.query.staffBranchAssignments.findFirst({
        where: and(
          eq(staffBranchAssignments.staffMemberId, criteria.staffMemberId),
          eq(staffBranchAssignments.branchId, criteria.branchId),
          eq(staffBranchAssignments.businessId, businessId),
          isNull(staffBranchAssignments.unassignedAt),
        ),
      });
      if (!assignment) return [];
      candidateStaffIds = [criteria.staffMemberId];
    } else {
      const assignments = await this.database
        .select({ staffMemberId: staffBranchAssignments.staffMemberId })
        .from(staffBranchAssignments)
        .innerJoin(
          staffMembers,
          and(
            eq(staffMembers.id, staffBranchAssignments.staffMemberId),
            eq(staffMembers.businessId, businessId),
            eq(staffMembers.status, 'active'),
          ),
        )
        .where(
          and(
            eq(staffBranchAssignments.businessId, businessId),
            eq(staffBranchAssignments.branchId, criteria.branchId),
            isNull(staffBranchAssignments.unassignedAt),
          ),
        );
      candidateStaffIds = assignments.map((a) => a.staffMemberId);
    }

    if (candidateStaffIds.length === 0) return [];

    const serviceConfigs = await this.database.query.staffServices.findMany({
      where: and(
        inArray(staffServices.staffMemberId, candidateStaffIds),
        eq(staffServices.serviceId, criteria.serviceId),
        eq(staffServices.businessId, businessId),
      ),
    });
    const configMap = new Map(serviceConfigs.map((c) => [c.staffMemberId, c]));

    const shifts = await this.database
      .select({
        staffMemberId: staffWorkSchedules.staffMemberId,
        startsAt: staffScheduleShifts.startsAt,
        endsAt: staffScheduleShifts.endsAt,
        effectiveFrom: staffWorkSchedules.effectiveFrom,
        recurrencePattern: staffWorkSchedules.recurrencePattern,
      })
      .from(staffScheduleShifts)
      .innerJoin(staffWorkSchedules, eq(staffScheduleShifts.workScheduleId, staffWorkSchedules.id))
      .where(
        and(
          eq(staffWorkSchedules.businessId, businessId),
          inArray(staffWorkSchedules.staffMemberId, candidateStaffIds),
          eq(staffWorkSchedules.branchId, criteria.branchId),
          lte(staffWorkSchedules.effectiveFrom, criteria.date),
          sql`(${staffWorkSchedules.effectiveUntil} IS NULL OR ${staffWorkSchedules.effectiveUntil} >= ${criteria.date})`,
          eq(staffScheduleShifts.dayOfWeek, criteria.dayOfWeek),
        ),
      );

    const shiftMap = new Map<string, { startsAt: string; endsAt: string }[]>();
    for (const shift of shifts) {
      if (!isScheduleActiveOnDate(shift.effectiveFrom, shift.recurrencePattern, criteria.date)) {
        continue;
      }
      const list = shiftMap.get(shift.staffMemberId) ?? [];
      list.push({ startsAt: shift.startsAt, endsAt: shift.endsAt });
      shiftMap.set(shift.staffMemberId, list);
    }

    const dayStart = criteria.dayStartUtc ?? new Date(`${criteria.date}T00:00:00.000Z`);
    const dayEnd = criteria.dayEndUtc ?? new Date(`${criteria.date}T23:59:59.999Z`);
    const timeOffRows = await this.database.query.staffTimeOff.findMany({
      where: and(
        eq(staffTimeOff.businessId, businessId),
        inArray(staffTimeOff.staffMemberId, candidateStaffIds),
        sql`${staffTimeOff.startsAt} < ${dayEnd} AND ${staffTimeOff.endsAt} > ${dayStart}`,
      ),
    });
    const timeOffMap = new Map<string, { startsAt: Date; endsAt: Date }[]>();
    for (const to of timeOffRows) {
      const list = timeOffMap.get(to.staffMemberId) ?? [];
      list.push({ startsAt: to.startsAt, endsAt: to.endsAt });
      timeOffMap.set(to.staffMemberId, list);
    }

    const candidates: StaffScheduleCandidate[] = [];
    for (const staffId of candidateStaffIds) {
      const config = configMap.get(staffId);
      if (!config?.isBookable) {
        continue;
      }
      const staffShifts = shiftMap.get(staffId) ?? [];
      if (staffShifts.length === 0) {
        continue;
      }

      candidates.push({
        staffMemberId: staffId,
        overrideDurationMinutes: config.overrideDurationMinutes ?? null,
        shifts: staffShifts,
        timeOff: timeOffMap.get(staffId) ?? [],
      });
    }

    return candidates;
  }

  // --- Staff Portfolio (staff_portfolio) ---

  private toPortfolioEntity(row: typeof staffPortfolio.$inferSelect): StaffPortfolioEntity {
    return {
      businessId: row.businessId,
      staffMemberId: row.staffMemberId,
      mediaFileId: row.mediaFileId,
      serviceId: row.serviceId,
      caption: row.caption,
      displayOrder: row.displayOrder,
    };
  }

  async listPortfolio(businessId: string, staffMemberId: string): Promise<StaffPortfolioEntity[]> {
    const rows = await this.database
      .select()
      .from(staffPortfolio)
      .where(
        and(
          eq(staffPortfolio.businessId, businessId),
          eq(staffPortfolio.staffMemberId, staffMemberId),
        ),
      )
      .orderBy(asc(staffPortfolio.displayOrder), asc(staffPortfolio.mediaFileId));

    return rows.map((row) => this.toPortfolioEntity(row));
  }

  async countPortfolio(businessId: string, staffMemberId: string): Promise<number> {
    const [row] = await this.database
      .select({ count: sql<number>`count(*)::int` })
      .from(staffPortfolio)
      .where(
        and(
          eq(staffPortfolio.businessId, businessId),
          eq(staffPortfolio.staffMemberId, staffMemberId),
        ),
      );

    return row?.count ?? 0;
  }

  async addPortfolioItem(
    businessId: string,
    staffMemberId: string,
    input: AddStaffPortfolioItemData,
  ): Promise<StaffPortfolioEntity> {
    try {
      const [inserted] = await this.database
        .insert(staffPortfolio)
        .values({
          businessId,
          staffMemberId,
          mediaFileId: input.mediaFileId,
          serviceId: input.serviceId,
          caption: input.caption,
          displayOrder: input.displayOrder,
        })
        .returning();

      if (!inserted) {
        throw new Error('Failed to insert staff portfolio item.');
      }

      return this.toPortfolioEntity(inserted);
    } catch (error: unknown) {
      handleUniqueConstraint(
        error,
        {
          staff_portfolio_pkey: 'This media file is already in the staff portfolio.',
          staff_portfolio: 'This media file is already in the staff portfolio.',
        },
        'This media file is already in the staff portfolio.',
      );
    }
  }

  async updatePortfolioItem(
    businessId: string,
    staffMemberId: string,
    mediaFileId: string,
    input: UpdateStaffPortfolioItemData,
  ): Promise<StaffPortfolioEntity | null> {
    const updateValues: Partial<typeof staffPortfolio.$inferInsert> = {};
    if (input.serviceId !== undefined) {
      updateValues.serviceId = input.serviceId;
    }
    if (input.caption !== undefined) {
      updateValues.caption = input.caption;
    }
    if (input.displayOrder !== undefined) {
      updateValues.displayOrder = input.displayOrder;
    }

    if (Object.keys(updateValues).length === 0) {
      const [existing] = await this.database
        .select()
        .from(staffPortfolio)
        .where(
          and(
            eq(staffPortfolio.businessId, businessId),
            eq(staffPortfolio.staffMemberId, staffMemberId),
            eq(staffPortfolio.mediaFileId, mediaFileId),
          ),
        )
        .limit(1);

      return existing ? this.toPortfolioEntity(existing) : null;
    }

    const [updated] = await this.database
      .update(staffPortfolio)
      .set(updateValues)
      .where(
        and(
          eq(staffPortfolio.businessId, businessId),
          eq(staffPortfolio.staffMemberId, staffMemberId),
          eq(staffPortfolio.mediaFileId, mediaFileId),
        ),
      )
      .returning();

    if (!updated) {
      return null;
    }

    return this.toPortfolioEntity(updated);
  }

  async removePortfolioItem(
    businessId: string,
    staffMemberId: string,
    mediaFileId: string,
  ): Promise<boolean> {
    const [deleted] = await this.database
      .delete(staffPortfolio)
      .where(
        and(
          eq(staffPortfolio.businessId, businessId),
          eq(staffPortfolio.staffMemberId, staffMemberId),
          eq(staffPortfolio.mediaFileId, mediaFileId),
        ),
      )
      .returning({ mediaFileId: staffPortfolio.mediaFileId });

    return Boolean(deleted);
  }
}
