'use client';

import {
  Badge,
  Button,
  Checkbox,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@salon/ui';
import {
  Calendar,
  Check,
  Crown,
  Mail,
  MoreVertical,
  RotateCcw,
  Scissors,
  Shield,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  useAssignMemberRole,
  useBusinessMembers,
  useBusinessRoles,
  useCapability,
} from '@/features/rbac';
import { staffAccess } from '../access';
import { useResendStaffInvitation } from '../hooks';
import type { StaffMember } from '../types';
import { TransferOwnershipDialog } from './transfer-ownership-dialog';

interface StaffCardProps {
  member: StaffMember;
  onSelect: (member: StaffMember) => void;
  onEditServices?: (member: StaffMember) => void;
  onEditSchedule?: (member: StaffMember) => void;
  onToggleStatus?: (member: StaffMember) => void;
  isSelected?: boolean;
  onToggleSelect?: (memberId: string) => void;
}

export function StaffCard({
  member,
  onSelect,
  onEditServices,
  onEditSchedule,
  onToggleStatus,
  isSelected,
  onToggleSelect,
}: StaffCardProps) {
  const { allowed: canUpdate } = useCapability(staffAccess.editBasics);
  const { allowed: canDelete } = useCapability(staffAccess.delete);
  const { allowed: canManageRoles, isOwner } = useCapability(staffAccess.manageRoles);
  const [isTransferDialogOpen, setIsTransferDialogOpen] = useState(false);

  const { data: businessMembers = [] } = useBusinessMembers(undefined, { enabled: canManageRoles });
  const { data: roles = [] } = useBusinessRoles(undefined, { enabled: canManageRoles });
  const assignRoleMutation = useAssignMemberRole();

  const assignableRoles = useMemo(
    () => roles.filter((r) => !r.isSystem || r.name.toLowerCase() !== 'owner'),
    [roles],
  );

  const bMember = businessMembers.find((m) => m.id === member.businessMemberId);
  const currentRoleId = bMember?.roleId || member.roleId;
  const currentRoleName = bMember?.roleName || member.roleName || 'Staff';
  const isOwnerMember = currentRoleName.toLowerCase() === 'owner';
  const resendMutation = useResendStaffInvitation();

  const initials =
    member.displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0])
      .join('')
      .toUpperCase() || 'ST';

  async function handleResendInvite() {
    try {
      await resendMutation.mutateAsync({ staffMemberId: member.id });
      toast.success(`Invitation email resent to ${member.email || member.displayName}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to resend invitation';
      toast.error(msg);
    }
  }

  async function handleAssignRole(roleId: string, roleName: string) {
    if (roleId === currentRoleId) return;
    if (currentRoleName.toLowerCase() === 'owner') {
      toast.error(
        'The business Owner role cannot be changed here. Use Transfer Ownership instead.',
      );
      return;
    }
    try {
      await assignRoleMutation.mutateAsync({
        memberId: member.businessMemberId,
        roleId,
      });
      toast.success(`Role changed to "${roleName}" for ${member.displayName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to change role');
    }
  }

  return (
    <div className="group relative flex items-center justify-between gap-4 p-4 rounded-card border border-border bg-surface hover:border-gray-300 hover:shadow-sm active:scale-[0.99] transition-[border-color,box-shadow,transform] duration-150 ease-out transform-gpu select-none">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {onToggleSelect && (
          <div className="shrink-0 relative z-10">
            <Checkbox
              checked={isSelected}
              onCheckedChange={() => onToggleSelect(member.id)}
              aria-label={`Select ${member.displayName}`}
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => onSelect(member)}
          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-none"
        >
          {/* Avatar with accent ring matching mobile-team-01 */}
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-faded border-2 border-primary/60 text-primary font-bold text-sm shadow-sm">
            <span>{initials}</span>
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-primary truncate group-hover:underline">
                {member.displayName}
              </h4>
              {member.status === 'inactive' ? (
                <Badge
                  variant="secondary"
                  className="text-2xs bg-surface-faded border border-border text-muted-foreground"
                >
                  Archived
                </Badge>
              ) : member.status === 'terminated' ? (
                <Badge variant="secondary" className="text-2xs">
                  Terminated
                </Badge>
              ) : member.invitationStatus === 'invited' ? (
                <Badge
                  variant="outline"
                  className="text-2xs border-warning/50 text-warning bg-surface"
                >
                  Invited
                </Badge>
              ) : member.invitationStatus === 'schedule_only' ? (
                <Badge variant="outline" className="text-2xs text-muted-foreground">
                  Schedule only
                </Badge>
              ) : (
                <Badge variant="outline" className="text-2xs">
                  Active
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-2xs font-semibold px-2 py-0.5 rounded-pill bg-surface-faded border border-border text-primary shrink-0">
                {currentRoleName}
              </span>
              <span className="text-2xs text-muted-foreground truncate">
                {member.jobTitle ? `${member.jobTitle} • ` : ''}
                {member.email || 'Schedule only'}
              </span>
            </div>
          </div>
        </button>
      </div>

      {/* Action dots menu */}
      <div className="shrink-0 relative z-10">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => e.stopPropagation()}
              aria-label="Staff member actions"
              className="h-9 w-9 p-0 rounded-btn text-muted-foreground hover:text-primary interactive-press-icon"
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onClick={() => onSelect(member)} className="gap-2 text-xs">
              <UserCheck className="h-3.5 w-3.5" />
              <span>View profile</span>
            </DropdownMenuItem>

            {member.invitationStatus === 'invited' && (
              <DropdownMenuItem
                onClick={handleResendInvite}
                disabled={resendMutation.isPending}
                className="gap-2 text-xs"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Resend invite</span>
              </DropdownMenuItem>
            )}

            {/* Quick Assign Permission Role Submenu (Non-Owner Members Only) */}
            {canManageRoles && !isOwnerMember && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="gap-2 text-xs">
                  <Shield className="h-3.5 w-3.5" />
                  <span>Assign role</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-48 p-1">
                  {assignableRoles.length === 0 ? (
                    <div className="p-2 text-xs text-muted-foreground text-center">
                      No roles available
                    </div>
                  ) : (
                    assignableRoles.map((r) => {
                      const isSelected = r.id === currentRoleId;
                      return (
                        <DropdownMenuItem
                          key={r.id}
                          onClick={() => handleAssignRole(r.id, r.name)}
                          className="flex items-center justify-between text-xs py-1.5 px-2 cursor-pointer rounded-input"
                        >
                          <span className={isSelected ? 'font-bold text-primary' : 'text-primary'}>
                            {r.name}
                          </span>
                          {isSelected && <Check className="h-3.5 w-3.5 text-primary" />}
                        </DropdownMenuItem>
                      );
                    })
                  )}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}

            {/* Transfer Workspace Ownership (Visible only to the current Owner on the Owner card) */}
            {isOwner && isOwnerMember && (
              <DropdownMenuItem
                onClick={() => setIsTransferDialogOpen(true)}
                className="gap-2 text-xs cursor-pointer"
              >
                <Crown className="h-3.5 w-3.5 text-primary" />
                <span>Transfer ownership</span>
              </DropdownMenuItem>
            )}

            {onEditServices && canUpdate && (
              <DropdownMenuItem onClick={() => onEditServices(member)} className="gap-2 text-xs">
                <Scissors className="h-3.5 w-3.5" />
                <span>Assign services</span>
              </DropdownMenuItem>
            )}
            {onEditSchedule && canUpdate && (
              <DropdownMenuItem onClick={() => onEditSchedule(member)} className="gap-2 text-xs">
                <Calendar className="h-3.5 w-3.5" />
                <span>Working schedule</span>
              </DropdownMenuItem>
            )}
            {onToggleStatus && canDelete && (
              <DropdownMenuItem
                onClick={() => onToggleStatus(member)}
                disabled={member.status === 'active' && isOwnerMember}
                className={`gap-2 text-xs cursor-pointer ${
                  member.status === 'active' ? 'text-danger focus:text-danger' : 'text-primary'
                }`}
                title={
                  member.status === 'active' && isOwnerMember
                    ? 'The business owner cannot be deactivated'
                    : undefined
                }
              >
                {member.status === 'active' ? (
                  <>
                    <UserX className="h-3.5 w-3.5" />
                    <span className={isOwnerMember ? 'text-muted-foreground' : undefined}>
                      {isOwnerMember ? 'Owner cannot be deactivated' : 'Deactivate member'}
                    </span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-3.5 w-3.5 text-primary" />
                    <span>Reactivate member</span>
                  </>
                )}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <TransferOwnershipDialog
        isOpen={isTransferDialogOpen}
        onClose={() => setIsTransferDialogOpen(false)}
        currentOwnerName={member.displayName}
      />
    </div>
  );
}
