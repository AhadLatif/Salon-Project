'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { UseFormReset } from 'react-hook-form';
import { useActiveBusiness } from '@/features/business/context';
import { useServices } from '@/features/services/hooks';
import { areStringSetsEqual, resolveEntityHydrationStrategy } from '@/lib/form-draft';
import type { StaffMemberDetail } from '../types';
import type { StaffProfileFormValues } from './staff-editor-schema';

interface UseStaffEditorDraftParams {
  isEditing: boolean;
  member?: StaffMemberDetail;
  currentRoleId?: string | null;
  defaultBranchId?: string;
  reset: UseFormReset<StaffProfileFormValues>;
}

export interface PersistedStaffBaseline {
  staffId: string;
  serviceIds: ReadonlySet<string>;
  branchIds: ReadonlySet<string>;
  primaryBranchId?: string;
  roleId?: string;
}

/**
 * Manages initial hydration vs. background refresh preservation (FE-10),
 * assignment dirty-state derivation (FE-08), and server-persisted baseline tracking
 * for partial-write reconciliation (FE-12) in StaffEditorView.
 */
export function useStaffEditorDraft({
  isEditing,
  member,
  currentRoleId,
  defaultBranchId,
  reset,
}: UseStaffEditorDraftParams) {
  const { activeBranch } = useActiveBusiness();
  const { data: catalogServices, isError: isServicesError } = useServices();
  const effectiveDefaultBranchId = activeBranch?.id ?? defaultBranchId;

  const hydratedStaffIdRef = useRef<string | null>(null);
  const seededRoleStaffIdRef = useRef<string | null>(null);
  const seededDefaultBranchRef = useRef(false);
  const seededDefaultServicesRef = useRef(false);

  const [selectedServiceIds, setSelectedServiceIds] = useState<Set<string>>(new Set());
  const [baselineServiceIds, setBaselineServiceIds] = useState<Set<string>>(new Set());
  const [serverServiceIds, setServerServiceIds] = useState<Set<string>>(new Set());

  const [selectedBranchIds, setSelectedBranchIds] = useState<Set<string>>(new Set());
  const [baselineBranchIds, setBaselineBranchIds] = useState<Set<string>>(new Set());
  const [serverBranchIds, setServerBranchIds] = useState<Set<string>>(new Set());

  const [primaryBranchId, setPrimaryBranchId] = useState<string | undefined>(undefined);
  const [baselinePrimaryBranchId, setBaselinePrimaryBranchId] = useState<string | undefined>(
    undefined,
  );
  const [serverPrimaryBranchId, setServerPrimaryBranchId] = useState<string | undefined>(undefined);

  const [selectedRoleId, setSelectedRoleId] = useState<string | undefined>(undefined);
  const [baselineRoleId, setBaselineRoleId] = useState<string | undefined>(undefined);

  const areServicesDirty = useMemo(
    () => !areStringSetsEqual(selectedServiceIds, baselineServiceIds),
    [selectedServiceIds, baselineServiceIds],
  );

  const areBranchesDirty = useMemo(
    () =>
      !areStringSetsEqual(selectedBranchIds, baselineBranchIds) ||
      (primaryBranchId ?? null) !== (baselinePrimaryBranchId ?? null),
    [selectedBranchIds, baselineBranchIds, primaryBranchId, baselinePrimaryBranchId],
  );

  const isRoleDirty = useMemo(() => {
    const effectiveSelected = selectedRoleId ?? currentRoleId ?? null;
    const effectiveBaseline = baselineRoleId ?? currentRoleId ?? null;
    return effectiveSelected !== effectiveBaseline;
  }, [selectedRoleId, baselineRoleId, currentRoleId]);

  const areServicesDirtyRef = useRef(areServicesDirty);
  areServicesDirtyRef.current = areServicesDirty;
  const areBranchesDirtyRef = useRef(areBranchesDirty);
  areBranchesDirtyRef.current = areBranchesDirty;
  const isRoleDirtyRef = useRef(isRoleDirty);
  isRoleDirtyRef.current = isRoleDirty;

  // Seed main branch once in create mode so UI selection matches what Save will persist,
  // while keeping untouched create-mode dismissal clean (FE-08 / FE-12).
  useEffect(() => {
    if (isEditing || seededDefaultBranchRef.current || !effectiveDefaultBranchId) return;
    seededDefaultBranchRef.current = true;
    const seeded = new Set([effectiveDefaultBranchId]);
    setSelectedBranchIds(seeded);
    setBaselineBranchIds(new Set(seeded));
    setPrimaryBranchId(effectiveDefaultBranchId);
    setBaselinePrimaryBranchId(effectiveDefaultBranchId);
  }, [isEditing, effectiveDefaultBranchId]);

  // Seed all active bookable services once in create mode so new team members can be booked
  // immediately after creation while keeping untouched dismissal clean (FE-08).
  useEffect(() => {
    if (
      isEditing ||
      seededDefaultServicesRef.current ||
      isServicesError ||
      !catalogServices ||
      catalogServices.length === 0
    ) {
      return;
    }
    seededDefaultServicesRef.current = true;
    const activeServiceIds = new Set(
      catalogServices.filter((s) => s.isActive && s.isBookable).map((s) => s.id),
    );
    setSelectedServiceIds(activeServiceIds);
    setBaselineServiceIds(new Set(activeServiceIds));
  }, [isEditing, catalogServices, isServicesError]);

  // Hydrate profile + service/branch sets once per staff member; preserve dirty state on refresh
  useEffect(() => {
    if (!isEditing) {
      hydratedStaffIdRef.current = null;
      seededRoleStaffIdRef.current = null;
      return;
    }
    if (!member) return;

    const strategy = resolveEntityHydrationStrategy({
      isEditing,
      hydratedId: hydratedStaffIdRef.current,
      incomingId: member.id,
    });

    const mappedValues: StaffProfileFormValues = {
      displayName: member.displayName,
      email: member.email || '',
      jobTitle: member.jobTitle || '',
      employmentType: member.employmentType,
      hireDate: member.hireDate || '',
      biography: member.biography || '',
      excludeFromAutoAssignment: member.excludeFromAutoAssignment,
    };

    const nextServices = new Set((member.serviceAssignments ?? []).map((a) => a.serviceId));
    const nextBranches = new Set((member.branchAssignments ?? []).map((b) => b.branchId));
    const nextPrimary = member.branchAssignments?.find((b) => b.isPrimary)?.branchId;

    if (strategy === 'initial-hydrate') {
      hydratedStaffIdRef.current = member.id;
      seededRoleStaffIdRef.current = null;
      reset(mappedValues);
      setSelectedServiceIds(nextServices);
      setBaselineServiceIds(new Set(nextServices));
      setServerServiceIds(new Set(nextServices));
      setSelectedBranchIds(nextBranches);
      setBaselineBranchIds(new Set(nextBranches));
      setServerBranchIds(new Set(nextBranches));
      setPrimaryBranchId(nextPrimary);
      setBaselinePrimaryBranchId(nextPrimary);
      setServerPrimaryBranchId(nextPrimary);
      setSelectedRoleId(undefined);
      setBaselineRoleId(undefined);
    } else if (strategy === 'preserve-dirty') {
      reset(mappedValues, { keepDirtyValues: true, keepErrors: true });
      setServerServiceIds(new Set(nextServices));
      setServerBranchIds(new Set(nextBranches));
      setServerPrimaryBranchId(nextPrimary);
      if (!areServicesDirtyRef.current) {
        setSelectedServiceIds(nextServices);
        setBaselineServiceIds(new Set(nextServices));
      }
      if (!areBranchesDirtyRef.current) {
        setSelectedBranchIds(nextBranches);
        setBaselineBranchIds(new Set(nextBranches));
        setPrimaryBranchId(nextPrimary);
        setBaselinePrimaryBranchId(nextPrimary);
      }
    }
  }, [member, isEditing, reset]);

  // Seed role independently per staff ID so async businessMembers resolution never resets typed form fields
  useEffect(() => {
    if (!isEditing || !member?.id || !currentRoleId) return;
    if (seededRoleStaffIdRef.current !== member.id) {
      seededRoleStaffIdRef.current = member.id;
      setBaselineRoleId(currentRoleId);
      setSelectedRoleId((prev) => prev ?? currentRoleId);
    } else if (!isRoleDirtyRef.current) {
      setBaselineRoleId(currentRoleId);
      setSelectedRoleId(currentRoleId);
    }
  }, [isEditing, member?.id, currentRoleId]);

  const commitPersistedBaseline = useCallback(
    ({
      staffId,
      serviceIds,
      branchIds,
      primaryBranchId: nextPrimary,
      roleId,
    }: PersistedStaffBaseline) => {
      hydratedStaffIdRef.current = staffId;
      const nextServices = new Set(serviceIds);
      const nextBranches = new Set(branchIds);
      setBaselineServiceIds(nextServices);
      setServerServiceIds(new Set(nextServices));
      setBaselineBranchIds(nextBranches);
      setServerBranchIds(new Set(nextBranches));
      setBaselinePrimaryBranchId(nextPrimary);
      setServerPrimaryBranchId(nextPrimary);
      if (roleId !== undefined) {
        seededRoleStaffIdRef.current = staffId;
        setBaselineRoleId(roleId);
      }
    },
    [],
  );

  return {
    selectedServiceIds,
    setSelectedServiceIds,
    selectedBranchIds,
    setSelectedBranchIds,
    primaryBranchId,
    setPrimaryBranchId,
    selectedRoleId,
    setSelectedRoleId,
    serverServiceIds,
    serverBranchIds,
    serverPrimaryBranchId,
    commitPersistedBaseline,
    areAssignmentsDirty: areServicesDirty || areBranchesDirty || isRoleDirty,
  };
}
