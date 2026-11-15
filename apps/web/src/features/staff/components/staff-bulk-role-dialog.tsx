'use client';

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@salon/ui';
import { Check, Loader2, Shield } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useAssignMemberRole, useBusinessMembers, useBusinessRoles } from '@/features/rbac';
import type { StaffMember } from '../types';

interface StaffBulkRoleDialogProps {
  isOpen: boolean;
  onClose: () => void;
  selectedMembers: StaffMember[];
  onSuccess: () => void;
}

export function StaffBulkRoleDialog({
  isOpen,
  onClose,
  selectedMembers,
  onSuccess,
}: StaffBulkRoleDialogProps) {
  const { data: roles = [], isLoading: isLoadingRoles } = useBusinessRoles();
  const { data: businessMembers = [] } = useBusinessMembers();
  const assignRoleMutation = useAssignMemberRole();

  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Map businessMemberId -> businessMember
  const memberMap = useMemo(() => {
    const map = new Map<string, (typeof businessMembers)[number]>();
    for (const b of businessMembers) {
      map.set(b.id, b);
    }
    return map;
  }, [businessMembers]);

  // Count total owners in business
  const totalOwners = useMemo(() => {
    return businessMembers.filter((b) => b.roleName.toLowerCase() === 'owner').length;
  }, [businessMembers]);

  // Filter out the Owner role (cannot be bulk-assigned)
  const assignableRoles = useMemo(() => {
    return roles.filter((r) => !r.isSystem || r.name.toLowerCase() !== 'owner');
  }, [roles]);

  // Selected role object
  const chosenRole = useMemo(() => {
    return assignableRoles.find((r) => r.id === selectedRoleId);
  }, [assignableRoles, selectedRoleId]);

  async function handleAssignBulkRoles() {
    if (!selectedRoleId || !chosenRole) {
      toast.error('Please select a permission role to assign.');
      return;
    }

    setIsSubmitting(true);
    let successCount = 0;
    let skippedOwnerCount = 0;
    let failedCount = 0;

    try {
      await Promise.all(
        selectedMembers.map(async (member) => {
          const bMember = memberMap.get(member.businessMemberId);
          const isCurrentOwner = bMember?.roleName.toLowerCase() === 'owner';

          // Protect owner against demotion
          if (isCurrentOwner) {
            skippedOwnerCount += 1;
            return;
          }

          // Skip if already in the target role
          if (bMember?.roleId === selectedRoleId) {
            successCount += 1;
            return;
          }

          try {
            await assignRoleMutation.mutateAsync({
              memberId: member.businessMemberId,
              roleId: selectedRoleId,
            });
            successCount += 1;
          } catch {
            failedCount += 1;
          }
        }),
      );

      if (successCount > 0) {
        toast.success(
          `Assigned role "${chosenRole.name}" to ${successCount} team member${
            successCount === 1 ? '' : 's'
          }.`,
        );
      }

      if (skippedOwnerCount > 0) {
        toast.info(
          'Account Owner was skipped because ownership can only be changed via Transfer Ownership.',
        );
      }

      if (failedCount > 0) {
        toast.error(`Failed to assign role to ${failedCount} team member(s).`);
      }

      onSuccess();
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent className="max-w-lg p-6 sm:p-7">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-faded border border-border text-primary shrink-0">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-primary">
                Assign permission role
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Update access permissions for {selectedMembers.length} selected team member
                {selectedMembers.length === 1 ? '' : 's'}.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Target Role Selector */}
          <div className="space-y-2">
            <label htmlFor="bulk-role-select" className="text-xs font-semibold text-primary block">
              Choose new role
            </label>
            <Select value={selectedRoleId} onValueChange={setSelectedRoleId}>
              <SelectTrigger id="bulk-role-select" className="h-11 text-xs rounded-input">
                <SelectValue placeholder={isLoadingRoles ? 'Loading roles…' : 'Select a role'} />
              </SelectTrigger>
              <SelectContent>
                {assignableRoles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs">{r.name}</span>
                        {r.isSystem && (
                          <span className="text-3xs font-semibold px-1.5 py-0.2 rounded-pill bg-surface-faded border border-border text-muted-foreground">
                            System
                          </span>
                        )}
                      </div>
                      <p className="text-3xs text-muted-foreground line-clamp-1">
                        {r.description ||
                          (r.name.toLowerCase() === 'owner'
                            ? 'Full superadmin access'
                            : 'Workspace permissions')}
                      </p>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {chosenRole && (
              <p className="text-2xs text-muted-foreground">
                All selected members will receive permissions configured for{' '}
                <strong className="text-primary font-semibold">{chosenRole.name}</strong>.
              </p>
            )}
          </div>

          {/* Selected Members Preview List */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-primary block">
              Selected team members ({selectedMembers.length})
            </span>
            <div className="max-h-44 overflow-y-auto divide-y divide-border border border-border rounded-input bg-surface-faded/30">
              {selectedMembers.map((member) => {
                const bMember = memberMap.get(member.businessMemberId);
                const currentRoleName = bMember?.roleName || member.jobTitle || 'Staff';
                const isCurrentOwner = currentRoleName.toLowerCase() === 'owner';

                const initials =
                  member.displayName
                    .split(' ')
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join('')
                    .toUpperCase() || 'TM';

                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between p-2.5 sm:px-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface border border-primary/40 text-primary font-bold text-2xs">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-primary truncate text-xs">
                          {member.displayName}
                        </p>
                        <p className="text-3xs text-muted-foreground truncate">
                          Current role: {currentRoleName}
                        </p>
                      </div>
                    </div>

                    {isCurrentOwner && totalOwners <= 1 && (
                      <span className="text-3xs font-semibold px-2 py-0.5 rounded-pill bg-danger-subtle text-danger border border-danger/20 shrink-0">
                        Sole Owner
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2.5 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-btn text-xs font-semibold h-9 px-4 border-border cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleAssignBulkRoles}
            disabled={!selectedRoleId || isSubmitting}
            className="rounded-btn text-xs font-semibold h-9 px-4 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Assigning roles…</span>
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>
                  Assign to {selectedMembers.length} member{selectedMembers.length === 1 ? '' : 's'}
                </span>
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
