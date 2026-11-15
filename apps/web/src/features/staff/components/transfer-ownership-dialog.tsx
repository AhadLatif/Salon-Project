'use client';

import {
  Button,
  Checkbox,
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
import { AlertTriangle, Crown, Loader2, ShieldAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useTransferOwnership } from '@/features/rbac';
import { useStaffMembers } from '../hooks';
import type { StaffMember } from '../types';

interface TransferOwnershipDialogProps {
  isOpen: boolean;
  onClose: () => void;
  currentOwnerName?: string;
  onSuccess?: () => void;
}

export function TransferOwnershipDialog({
  isOpen,
  onClose,
  currentOwnerName,
  onSuccess,
}: TransferOwnershipDialogProps) {
  const {
    data: staffMembers = [],
    isLoading: isLoadingStaff,
    isError: isStaffError,
    refetch: refetchStaff,
  } = useStaffMembers();
  const transferOwnershipMutation = useTransferOwnership();

  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [hasAcknowledged, setHasAcknowledged] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filter eligible team members: must be active in workspace, invitation accepted, and not currently Owner
  const eligibleMembers = useMemo(() => {
    return staffMembers.filter(
      (m: StaffMember) =>
        m.status === 'active' &&
        m.invitationStatus === 'active' &&
        m.roleName?.toLowerCase() !== 'owner',
    );
  }, [staffMembers]);

  const selectedMember = useMemo(
    () => eligibleMembers.find((m) => m.id === selectedStaffId),
    [eligibleMembers, selectedStaffId],
  );

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setSelectedStaffId('');
      setHasAcknowledged(false);
      setErrorMessage(null);
      onClose();
    }
  };

  const handleTransfer = async () => {
    if (!selectedMember) {
      setErrorMessage('Please select a team member to take over workspace ownership.');
      return;
    }

    if (!hasAcknowledged) {
      setErrorMessage('Please confirm that you understand the ownership transfer terms.');
      return;
    }

    setErrorMessage(null);

    try {
      await transferOwnershipMutation.mutateAsync({
        newOwnerMemberId: selectedMember.businessMemberId,
      });

      toast.success('Ownership transferred successfully', {
        description: `${selectedMember.displayName} is now the primary Account Owner. Your role has been updated to Administrator.`,
      });

      handleOpenChange(false);
      onSuccess?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to transfer ownership.';
      setErrorMessage(msg);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md p-6 space-y-5">
        <DialogHeader className="space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-danger-subtle text-danger border border-danger/20 mb-1">
            <Crown className="h-6 w-6 text-danger" />
          </div>
          <DialogTitle className="text-base font-bold text-primary">
            Transfer workspace ownership
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
            Every salon must have exactly one primary Account Owner. Transferring ownership is an
            irreversible superadmin action.
          </DialogDescription>
        </DialogHeader>

        {/* Warning Banner */}
        <div className="rounded-card border border-warning/40 bg-surface-faded p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <AlertTriangle className="h-4 w-4 text-primary shrink-0" />
            <span>Important ownership rules:</span>
          </div>
          <ul className="text-2xs text-muted-foreground space-y-1 list-disc list-inside">
            <li>The selected team member will become the sole Account Owner.</li>
            <li>
              {currentOwnerName
                ? `${currentOwnerName}'s role will automatically be changed to Administrator (High access).`
                : 'Your role will automatically be changed to Administrator (High access).'}
            </li>
            <li>Only active team members with accepted login invitations can become the Owner.</li>
          </ul>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-input border border-danger/30 bg-danger-subtle p-3 text-xs text-danger font-medium flex items-center gap-2"
          >
            <ShieldAlert className="h-4 w-4 shrink-0 text-danger" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Select New Owner */}
        <div className="space-y-1.5">
          <label htmlFor="select-new-owner" className="text-xs font-semibold text-primary">
            Select new owner <span className="text-danger">*</span>
          </label>
          {isLoadingStaff ? (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : isStaffError ? (
            <div className="rounded-input border border-danger/30 bg-danger-subtle p-3 text-xs text-danger flex items-center justify-between">
              <span>Failed to load team members</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => refetchStaff()}
                className="text-2xs h-7 px-2.5 rounded-btn"
              >
                Retry
              </Button>
            </div>
          ) : eligibleMembers.length === 0 ? (
            <p className="text-xs text-muted-foreground italic rounded-input border border-border bg-surface-faded p-3">
              No eligible active team members found. Team members must accept their login
              invitations before they can take over workspace ownership.
            </p>
          ) : (
            <Select value={selectedStaffId} onValueChange={(val) => setSelectedStaffId(val)}>
              <SelectTrigger id="select-new-owner" className="rounded-input text-xs h-10">
                <SelectValue placeholder="Choose an active team member..." />
              </SelectTrigger>
              <SelectContent className="max-h-56">
                {eligibleMembers.map((member) => (
                  <SelectItem key={member.id} value={member.id} className="text-xs cursor-pointer">
                    <div className="flex items-center justify-between gap-3 w-full">
                      <span className="font-semibold text-primary">{member.displayName}</span>
                      <span className="text-2xs text-muted-foreground">
                        ({member.roleName || 'Staff'})
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* Acknowledgment Checkbox */}
        <div className="pt-1">
          <label
            htmlFor="acknowledge-transfer"
            className="flex items-start gap-2.5 cursor-pointer select-none"
          >
            <Checkbox
              id="acknowledge-transfer"
              checked={hasAcknowledged}
              onCheckedChange={(checked) => setHasAcknowledged(checked)}
              disabled={!selectedMember}
              aria-label="Acknowledge ownership transfer"
              className="mt-0.5"
            />
            <span className="text-xs text-muted-foreground leading-snug">
              I understand that I am transferring primary ownership of this workspace to{' '}
              <strong className="text-primary font-semibold">
                {selectedMember ? selectedMember.displayName : 'the selected member'}
              </strong>
              .
            </span>
          </label>
        </div>

        <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-2 border-t border-border">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={transferOwnershipMutation.isPending}
            className="rounded-btn text-xs font-semibold h-9 px-4 border-border hover:bg-surface-faded cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleTransfer}
            disabled={!selectedMember || !hasAcknowledged || transferOwnershipMutation.isPending}
            className="rounded-btn text-xs font-semibold h-9 px-5 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer disabled:opacity-50"
          >
            {transferOwnershipMutation.isPending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                <span>Transferring ownership...</span>
              </>
            ) : (
              <span>Confirm & Transfer</span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
