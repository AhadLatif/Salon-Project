'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useBranches } from '@/features/branches/hooks';
import { useCapability } from '@/features/rbac';
import { useStaffMembers } from '@/features/staff/hooks';
import { areStringSetsEqual } from '@/lib/form-draft';
import { serviceAccess } from '../access';

export function useServiceAssignmentDraft(isEditing: boolean) {
  const { allowed: canAssignTeam } = useCapability(serviceAccess.assignTeam);
  const { data: branches, isError: isBranchesError } = useBranches();
  const { data: staffMembers, isError: isStaffError } = useStaffMembers({
    enabled: !isEditing && canAssignTeam,
  });

  const seededBranchesRef = useRef(false);
  const seededStaffRef = useRef(false);

  const [selectedBranchIds, setSelectedBranchIds] = useState<Set<string>>(new Set());
  const [baselineBranchIds, setBaselineBranchIds] = useState<Set<string>>(new Set());
  const [selectedStaffIds, setSelectedStaffIds] = useState<Set<string>>(new Set());
  const [baselineStaffIds, setBaselineStaffIds] = useState<Set<string>>(new Set());

  // Seed all active branches once in create mode so new services are bookable at all locations
  // by default (Fresha standard) while keeping untouched dismissal clean (FE-08).
  useEffect(() => {
    if (isEditing || seededBranchesRef.current || isBranchesError || !branches) return;
    if (branches.length === 0) return;
    seededBranchesRef.current = true;
    const activeIds = new Set(branches.filter((b) => b.status === 'active').map((b) => b.id));
    setSelectedBranchIds(activeIds);
    setBaselineBranchIds(new Set(activeIds));
  }, [isEditing, branches, isBranchesError]);

  // Seed all active staff members once in create mode so new services can be performed by all
  // active team members by default while keeping untouched dismissal clean (FE-08).
  useEffect(() => {
    if (isEditing || seededStaffRef.current || isStaffError || !staffMembers) return;
    if (staffMembers.length === 0) return;
    seededStaffRef.current = true;
    const activeIds = new Set(staffMembers.filter((m) => m.status === 'active').map((m) => m.id));
    setSelectedStaffIds(activeIds);
    setBaselineStaffIds(new Set(activeIds));
  }, [isEditing, staffMembers, isStaffError]);

  const handleToggleBranch = (branchId: string) => {
    setSelectedBranchIds((prev) => {
      const next = new Set(prev);
      if (next.has(branchId)) next.delete(branchId);
      else next.add(branchId);
      return next;
    });
  };

  const handleToggleStaff = (staffId: string) => {
    setSelectedStaffIds((prev) => {
      const next = new Set(prev);
      if (next.has(staffId)) next.delete(staffId);
      else next.add(staffId);
      return next;
    });
  };

  const handleSelectAllStaff = (staffIds: string[]) => setSelectedStaffIds(new Set(staffIds));
  const handleClearStaff = () => setSelectedStaffIds(new Set());

  const areAssignmentsDirty = useMemo(
    () =>
      !isEditing &&
      (!areStringSetsEqual(selectedBranchIds, baselineBranchIds) ||
        !areStringSetsEqual(selectedStaffIds, baselineStaffIds)),
    [isEditing, selectedBranchIds, baselineBranchIds, selectedStaffIds, baselineStaffIds],
  );

  return {
    selectedBranchIds,
    selectedStaffIds,
    handleToggleBranch,
    handleToggleStaff,
    handleSelectAllStaff,
    handleClearStaff,
    areAssignmentsDirty,
  };
}
