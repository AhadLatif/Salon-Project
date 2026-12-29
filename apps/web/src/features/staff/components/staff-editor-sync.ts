import type {
  AssignBranchInput,
  AssignServiceInput,
  CreateStaffMemberInput,
  StaffMember,
  StaffMemberDetail,
  UpdateStaffMemberInput,
} from '../api';
import type { StaffProfileFormValues } from './staff-editor-schema';

export interface MutationExecutor<TInput, TResult = unknown> {
  mutateAsync: (input: TInput) => Promise<TResult>;
}

export interface BranchSyncPlanInput {
  initialBranchIds: ReadonlySet<string>;
  initialPrimaryBranchId?: string;
  selectedBranchIds: ReadonlySet<string>;
  primaryBranchId?: string;
}

export interface BranchSyncPlan {
  effectivePrimaryBranchId?: string;
  promoteOrAddPrimary: string | null;
  additionalBranchesToAdd: string[];
  branchesToRemove: string[];
}

/**
 * Computes the ordered branch mutation plan (FE-12):
 * 1. `promoteOrAddPrimary`: newly added primary OR existing secondary promoted to primary
 *    (skips if `effectivePrimaryBranchId` is already the server primary to avoid 409 Conflict).
 * 2. `additionalBranchesToAdd`: newly added secondary branches (`isPrimary: false`).
 * 3. `branchesToRemove`: previously assigned branches removed from `selectedBranchIds`.
 */
export function computeBranchSyncPlan({
  initialBranchIds,
  initialPrimaryBranchId,
  selectedBranchIds,
  primaryBranchId,
}: BranchSyncPlanInput): BranchSyncPlan {
  const effectivePrimaryBranchId =
    selectedBranchIds.size === 0
      ? undefined
      : primaryBranchId && selectedBranchIds.has(primaryBranchId)
        ? primaryBranchId
        : Array.from(selectedBranchIds)[0];

  const needsPrimaryWrite =
    effectivePrimaryBranchId !== undefined &&
    (!initialBranchIds.has(effectivePrimaryBranchId) ||
      initialPrimaryBranchId !== effectivePrimaryBranchId);

  const promoteOrAddPrimary = needsPrimaryWrite ? effectivePrimaryBranchId : null;

  const additionalBranchesToAdd = Array.from(selectedBranchIds).filter(
    (id) => !initialBranchIds.has(id) && id !== promoteOrAddPrimary,
  );

  const branchesToRemove = Array.from(initialBranchIds).filter((id) => !selectedBranchIds.has(id));

  return {
    effectivePrimaryBranchId,
    promoteOrAddPrimary,
    additionalBranchesToAdd,
    branchesToRemove,
  };
}

export class StaffSyncPartialError extends Error {
  readonly staffId: string;
  readonly isNew: boolean;
  readonly committedServiceIds: Set<string>;
  readonly committedBranchIds: Set<string>;
  readonly committedPrimaryBranchId?: string;
  readonly committedRoleId?: string;

  constructor(params: {
    message: string;
    staffId: string;
    isNew: boolean;
    committedServiceIds: Set<string>;
    committedBranchIds: Set<string>;
    committedPrimaryBranchId?: string;
    committedRoleId?: string;
  }) {
    super(params.message);
    this.name = 'StaffSyncPartialError';
    this.staffId = params.staffId;
    this.isNew = params.isNew;
    this.committedServiceIds = params.committedServiceIds;
    this.committedBranchIds = params.committedBranchIds;
    this.committedPrimaryBranchId = params.committedPrimaryBranchId;
    this.committedRoleId = params.committedRoleId;
  }
}

export interface SyncStaffParams {
  data: StaffProfileFormValues;
  isEditing: boolean;
  staffMemberId?: string;
  member?: StaffMemberDetail | null;
  selectedRoleId?: string;
  currentRoleId?: string | null;
  selectedServiceIds: ReadonlySet<string>;
  selectedBranchIds: ReadonlySet<string>;
  primaryBranchId?: string;
  serverServiceIds?: ReadonlySet<string>;
  serverBranchIds?: ReadonlySet<string>;
  serverPrimaryBranchId?: string;
  createMutation: MutationExecutor<CreateStaffMemberInput, StaffMember>;
  updateMutation: MutationExecutor<
    { staffMemberId: string; payload: UpdateStaffMemberInput },
    StaffMember | StaffMemberDetail
  >;
  assignServiceMutation: MutationExecutor<{ staffMemberId: string; payload: AssignServiceInput }>;
  unassignServiceMutation: MutationExecutor<{ staffMemberId: string; serviceId: string }>;
  assignBranchMutation: MutationExecutor<{ staffMemberId: string; payload: AssignBranchInput }>;
  unassignBranchMutation: MutationExecutor<{ staffMemberId: string; branchId: string }>;
  assignRoleMutation?: MutationExecutor<{ memberId: string; roleId: string }>;
}

export interface SyncStaffResult {
  staffId: string;
  displayName: string;
  isNew: boolean;
  committedServiceIds: Set<string>;
  committedBranchIds: Set<string>;
  committedPrimaryBranchId?: string;
  committedRoleId?: string;
}

export async function syncStaffMember({
  data,
  isEditing,
  staffMemberId,
  member,
  selectedRoleId,
  currentRoleId,
  selectedServiceIds,
  selectedBranchIds,
  primaryBranchId,
  serverServiceIds,
  serverBranchIds,
  serverPrimaryBranchId,
  createMutation,
  updateMutation,
  assignServiceMutation,
  unassignServiceMutation,
  assignBranchMutation,
  unassignBranchMutation,
  assignRoleMutation,
}: SyncStaffParams): Promise<SyncStaffResult> {
  let targetStaffId: string;
  let isNew = false;

  const initialServiceIds = isEditing
    ? new Set(serverServiceIds ?? (member?.serviceAssignments ?? []).map((item) => item.serviceId))
    : new Set<string>();

  const initialBranchIds = isEditing
    ? new Set(serverBranchIds ?? (member?.branchAssignments ?? []).map((item) => item.branchId))
    : new Set<string>();

  const initialPrimaryBranchId = isEditing
    ? (serverPrimaryBranchId ?? member?.branchAssignments?.find((item) => item.isPrimary)?.branchId)
    : undefined;

  if (isEditing && staffMemberId) {
    targetStaffId = staffMemberId;
    const isScheduleOnly = member?.invitationStatus === 'schedule_only';
    const isInvited = member?.invitationStatus === 'invited';
    const canUpdateEmail = !member || isScheduleOnly || isInvited;

    const targetEmail = canUpdateEmail
      ? data.email && data.email.trim().length > 0
        ? data.email.trim()
        : member?.email
          ? null
          : undefined
      : undefined;

    const isRoleChanging = Boolean(
      selectedRoleId && selectedRoleId !== (currentRoleId ?? member?.roleId ?? undefined),
    );

    await updateMutation.mutateAsync({
      staffMemberId,
      payload: {
        displayName: data.displayName.trim(),
        email: targetEmail,
        roleId: isRoleChanging ? selectedRoleId : undefined,
        jobTitle: data.jobTitle?.trim() || null,
        employmentType: data.employmentType,
        hireDate: data.hireDate || null,
        biography: data.biography?.trim() || null,
        excludeFromAutoAssignment: data.excludeFromAutoAssignment,
      },
    });
  } else {
    isNew = true;
    const created = await createMutation.mutateAsync({
      displayName: data.displayName.trim(),
      email: data.email?.trim() || null,
      roleId: selectedRoleId || data.roleId || null,
      jobTitle: data.jobTitle?.trim() || null,
      employmentType: data.employmentType,
      hireDate: data.hireDate || null,
      biography: data.biography?.trim() || null,
      excludeFromAutoAssignment: data.excludeFromAutoAssignment,
    });
    targetStaffId = created.id;
  }

  const committedServiceIds = new Set(initialServiceIds);
  const committedBranchIds = new Set(initialBranchIds);
  let committedPrimaryBranchId = initialPrimaryBranchId;
  let committedRoleId = currentRoleId ?? undefined;

  try {
    // 1. Sync Services sequentially so partial commits are accurately recorded
    const servicesToAdd = Array.from(selectedServiceIds).filter(
      (id) => !committedServiceIds.has(id),
    );
    const servicesToRemove = Array.from(committedServiceIds).filter(
      (id) => !selectedServiceIds.has(id),
    );

    for (const serviceId of servicesToAdd) {
      await assignServiceMutation.mutateAsync({
        staffMemberId: targetStaffId,
        payload: { serviceId, isBookable: true },
      });
      committedServiceIds.add(serviceId);
    }

    for (const serviceId of servicesToRemove) {
      await unassignServiceMutation.mutateAsync({
        staffMemberId: targetStaffId,
        serviceId,
      });
      committedServiceIds.delete(serviceId);
    }

    // 2. Sync Branches in safe CAS order: promote/add primary -> add secondaries -> remove old
    const branchPlan = computeBranchSyncPlan({
      initialBranchIds: committedBranchIds,
      initialPrimaryBranchId: committedPrimaryBranchId,
      selectedBranchIds,
      primaryBranchId,
    });

    if (branchPlan.promoteOrAddPrimary) {
      await assignBranchMutation.mutateAsync({
        staffMemberId: targetStaffId,
        payload: { branchId: branchPlan.promoteOrAddPrimary, isPrimary: true },
      });
      committedBranchIds.add(branchPlan.promoteOrAddPrimary);
      committedPrimaryBranchId = branchPlan.promoteOrAddPrimary;
    }

    for (const branchId of branchPlan.additionalBranchesToAdd) {
      await assignBranchMutation.mutateAsync({
        staffMemberId: targetStaffId,
        payload: { branchId, isPrimary: false },
      });
      committedBranchIds.add(branchId);
    }

    for (const branchId of branchPlan.branchesToRemove) {
      await unassignBranchMutation.mutateAsync({
        staffMemberId: targetStaffId,
        branchId,
      });
      committedBranchIds.delete(branchId);
      if (committedPrimaryBranchId === branchId) {
        committedPrimaryBranchId = branchPlan.effectivePrimaryBranchId;
      }
    }

    // 3. Persist RBAC role reassignment if updated on an existing business member
    if (
      assignRoleMutation &&
      member?.businessMemberId &&
      selectedRoleId &&
      selectedRoleId !== currentRoleId
    ) {
      await assignRoleMutation.mutateAsync({
        memberId: member.businessMemberId,
        roleId: selectedRoleId,
      });
      committedRoleId = selectedRoleId;
    }
  } catch (stepErr) {
    const detail = stepErr instanceof Error ? stepErr.message : 'Unable to finish assignment sync.';
    throw new StaffSyncPartialError({
      message: `Profile saved, but some assignments did not finish: ${detail} Click Save again to retry only the remaining changes.`,
      staffId: targetStaffId,
      isNew,
      committedServiceIds,
      committedBranchIds,
      committedPrimaryBranchId,
      committedRoleId,
    });
  }

  return {
    staffId: targetStaffId,
    displayName: data.displayName.trim(),
    isNew,
    committedServiceIds,
    committedBranchIds,
    committedPrimaryBranchId,
    committedRoleId,
  };
}
