'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useDeactivateStaffMember, useUpdateStaffMember } from '../hooks';
import type { StaffMemberDetail } from '../types';

interface UseStaffStatusToggleParams {
  staffMemberId?: string | null;
  member?: StaffMemberDetail | null;
  isOwnerMember: boolean;
  deactivatedMessage?: string;
}

/**
 * Shared status-toggle and deactivation confirmation state for StaffEditorView
 * and StaffDetailDrawer (FE-22).
 */
export function useStaffStatusToggle({
  staffMemberId,
  member,
  isOwnerMember,
  deactivatedMessage = 'Team member deactivated',
}: UseStaffStatusToggleParams) {
  const [isDeactivateDialogOpen, setIsDeactivateDialogOpen] = useState(false);
  const [deactivateError, setDeactivateError] = useState<string | null>(null);
  const deactivateMutation = useDeactivateStaffMember();
  const updateMutation = useUpdateStaffMember();

  async function requestToggleStatus() {
    if (!staffMemberId || !member) return;
    if (member.status === 'active') {
      if (isOwnerMember) {
        toast.error('The business owner cannot be deactivated. Transfer ownership first.');
        return;
      }
      setDeactivateError(null);
      setIsDeactivateDialogOpen(true);
      return;
    }
    try {
      await updateMutation.mutateAsync({
        staffMemberId,
        payload: { status: 'active' },
      });
      toast.success('Team member reactivated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to change member status');
    }
  }

  async function confirmDeactivate() {
    if (!staffMemberId) return;
    setDeactivateError(null);
    try {
      await deactivateMutation.mutateAsync(staffMemberId);
      setIsDeactivateDialogOpen(false);
      toast.success(deactivatedMessage);
    } catch (err) {
      setDeactivateError(err instanceof Error ? err.message : 'Failed to deactivate team member');
    }
  }

  return {
    isDeactivateDialogOpen,
    setIsDeactivateDialogOpen,
    deactivateError,
    isDeactivating: deactivateMutation.isPending,
    isTogglingStatus: deactivateMutation.isPending || updateMutation.isPending,
    requestToggleStatus,
    confirmDeactivate,
    updateMutation,
  };
}
