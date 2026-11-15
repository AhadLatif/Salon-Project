'use client';

import {
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@salon/ui';
import { Check, ChevronDown, Clock, Crown, Shield } from 'lucide-react';
import { useMemo } from 'react';
import { toast } from 'sonner';
import {
  useAssignMemberRole,
  useBusinessMembers,
  useBusinessRoles,
  useCapability,
} from '@/features/rbac';
import { staffAccess } from '../access';
import type { DetailTab, StaffMemberDetail } from '../types';

interface StaffDetailTabsProps {
  activeTab: DetailTab;
  member: StaffMemberDetail;
  onEdit: (memberId: string) => void;
}

export function StaffDetailTabs({ activeTab, member, onEdit }: StaffDetailTabsProps) {
  const assignedServices = member.serviceAssignments ?? [];
  const assignedBranches = member.branchAssignments ?? [];

  const { allowed: canManageRoles } = useCapability(staffAccess.manageRoles);

  const { data: businessMembers = [] } = useBusinessMembers(undefined, { enabled: canManageRoles });
  const { data: roles = [] } = useBusinessRoles(undefined, { enabled: canManageRoles });
  const assignRoleMutation = useAssignMemberRole();

  const bMember = businessMembers.find((m) => m.id === member.businessMemberId);
  const currentRoleId = bMember?.roleId || member.roleId;
  const currentRoleName = bMember?.roleName || member.roleName || 'Staff';
  const isOwnerMember = currentRoleName.toLowerCase() === 'owner';

  const assignableRoles = useMemo(
    () => roles.filter((r) => !r.isSystem || r.name.toLowerCase() !== 'owner'),
    [roles],
  );

  async function handleAssignRole(roleId: string, roleName: string) {
    if (roleId === currentRoleId) return;
    try {
      if (isOwnerMember) {
        toast.error(
          'The business Owner role cannot be changed directly. Use Transfer Ownership instead.',
        );
        return;
      }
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
    <>
      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="p-4 rounded-input border border-border bg-surface-faded/30 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Employment
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-muted-foreground block text-2xs">Job Title</span>
                <span className="font-semibold text-primary">
                  {member.jobTitle || 'Team Member'}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block text-2xs">Permission Role</span>
                <div className="mt-1">
                  {isOwnerMember ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-xs font-semibold border border-warning/40 bg-surface-faded text-primary">
                      <Crown className="h-3 w-3 text-warning shrink-0" />
                      <span>Owner</span>
                    </span>
                  ) : canManageRoles ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          disabled={assignRoleMutation.isPending}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-xs font-semibold border border-border bg-surface hover:bg-surface-faded cursor-pointer transition-colors max-w-[170px] truncate"
                          title="Change permission role"
                        >
                          <Shield className="h-3 w-3 text-muted-foreground shrink-0" />
                          <span className="text-primary truncate">{currentRoleName}</span>
                          <ChevronDown className="h-3 w-3 text-muted-foreground shrink-0" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-56 p-1">
                        <div className="px-2 py-1.5 text-2xs font-bold uppercase tracking-wider text-muted-foreground border-b border-border/50">
                          Assign permission role
                        </div>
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
                                className="flex items-center justify-between text-xs py-2 px-2.5 cursor-pointer rounded-input"
                              >
                                <div className="flex flex-col min-w-0 pr-2">
                                  <span
                                    className={`font-semibold truncate ${
                                      isSelected ? 'text-primary' : 'text-primary/90'
                                    }`}
                                  >
                                    {r.name}
                                  </span>
                                  <span className="text-3xs text-muted-foreground line-clamp-1">
                                    {r.description || 'Workspace access'}
                                  </span>
                                </div>
                                {isSelected && (
                                  <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                                )}
                              </DropdownMenuItem>
                            );
                          })
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-xs font-semibold border border-border bg-surface-faded text-primary max-w-[170px] truncate">
                      <Shield className="h-3 w-3 text-muted-foreground shrink-0" />
                      <span className="truncate">{currentRoleName}</span>
                    </div>
                  )}
                </div>
              </div>
              <div>
                <span className="text-muted-foreground block text-2xs">Employment Type</span>
                <span className="font-semibold text-primary capitalize">
                  {member.employmentType.replace('_', ' ')}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block text-2xs">Start Date</span>
                <span className="font-semibold text-primary">
                  {member.hireDate || 'Not specified'}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block text-2xs">Calendar Bookings</span>
                <span className="font-semibold text-primary">
                  {member.excludeFromAutoAssignment ? 'Disabled' : 'Enabled'}
                </span>
              </div>
              <div className="sm:col-span-2 pt-2 border-t border-border/50">
                <span className="text-muted-foreground block text-2xs">Workspace Account</span>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-primary">
                    {member.email || 'No email attached'}
                  </span>
                  {member.invitationStatus === 'active' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill text-2xs font-semibold bg-success-subtle text-success border border-success/30">
                      <Check className="h-3 w-3" />
                      Active account
                    </span>
                  ) : member.invitationStatus === 'invited' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill text-2xs font-semibold bg-warning/10 text-warning border border-warning/30">
                      <Clock className="h-3 w-3" />
                      Invitation pending
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill text-2xs font-semibold bg-surface-faded text-muted-foreground border border-border">
                      Schedule-only (No login)
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-input border border-border bg-surface-faded/30 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Allocations
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-muted-foreground block text-2xs">Assigned Services</span>
                <span className="font-semibold text-primary">
                  {assignedServices.length} service{assignedServices.length === 1 ? '' : 's'}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block text-2xs">Locations</span>
                <span className="font-semibold text-primary">
                  {assignedBranches.length} branch{assignedBranches.length === 1 ? '' : 'es'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PERSONAL */}
      {activeTab === 'personal' && (
        <div className="space-y-4">
          <div className="p-4 rounded-input border border-border bg-surface-faded/30 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Biography & Notes
            </h4>
            <p className="text-xs text-gray-700 leading-relaxed">
              {member.biography || 'No private notes or biography recorded.'}
            </p>
          </div>
        </div>
      )}

      {/* TAB 3: WORKSPACE */}
      {activeTab === 'workspace' && (
        <div className="space-y-4">
          <div className="p-4 rounded-input border border-border bg-surface-faded/30 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Workspace Permissions ({currentRoleName})
              </h4>
              <button
                type="button"
                onClick={() => onEdit(member.id)}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            <p className="text-xs text-gray-700">
              Assigned to the{' '}
              <strong className="font-semibold text-primary">{currentRoleName}</strong> permission
              role.
            </p>
          </div>
          <div className="p-4 rounded-input border border-border bg-surface-faded/30 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Assigned Services ({assignedServices.length})
              </h4>
              <button
                type="button"
                onClick={() => onEdit(member.id)}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            {assignedServices.length === 0 ? (
              <p className="text-xs text-muted-foreground">No services assigned yet.</p>
            ) : (
              <p className="text-xs text-gray-700">
                Qualified to provide {assignedServices.length} catalog service
                {assignedServices.length === 1 ? '' : 's'}.
              </p>
            )}
          </div>

          <div className="p-4 rounded-input border border-border bg-surface-faded/30 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Assigned Locations ({assignedBranches.length})
              </h4>
              <button
                type="button"
                onClick={() => onEdit(member.id)}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            {assignedBranches.length === 0 ? (
              <p className="text-xs text-muted-foreground">No branches assigned.</p>
            ) : (
              <p className="text-xs text-gray-700">
                Available across {assignedBranches.length} branch location
                {assignedBranches.length === 1 ? '' : 's'}.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PAY */}
      {activeTab === 'pay' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between py-2 border-b border-border">
            <span className="text-xs font-semibold text-primary">Wages and Timesheets</span>
            <Badge variant="secondary" className="text-2xs">
              Soon
            </Badge>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-border">
            <span className="text-xs font-semibold text-primary">Commissions</span>
            <Badge variant="secondary" className="text-2xs">
              Soon
            </Badge>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Pay runs
              </h4>
              <Badge variant="secondary" className="text-2xs">
                Soon
              </Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-input bg-surface-faded/50 border border-border">
                <span className="text-muted-foreground block text-2xs mb-0.5">
                  Preferred payment method
                </span>
                <span className="font-semibold text-primary">Pay manually</span>
              </div>
              <div className="p-3.5 rounded-input bg-surface-faded/50 border border-border">
                <span className="text-muted-foreground block text-2xs mb-0.5">
                  Payment processing fees
                </span>
                <span className="font-semibold text-primary">Business pays</span>
              </div>
              <div className="p-3.5 rounded-input bg-surface-faded/50 border border-border">
                <span className="text-muted-foreground block text-2xs mb-0.5">New client fees</span>
                <span className="font-semibold text-primary">Business pays</span>
              </div>
              <div className="p-3.5 rounded-input bg-surface-faded/50 border border-border">
                <span className="text-muted-foreground block text-2xs mb-0.5">Cash advances</span>
                <span className="font-semibold text-primary">Disabled</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
