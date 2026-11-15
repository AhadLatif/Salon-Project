'use client';

import {
  Badge,
  Button,
  Card,
  Checkbox,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@salon/ui';
import { Check, ChevronDown, ChevronRight, Crown, RotateCcw, Shield } from 'lucide-react';
import { useMemo } from 'react';
import { toast } from 'sonner';
import {
  useAssignMemberRole,
  useBusinessMembers,
  useBusinessRoles,
  useCapability,
} from '@/features/rbac';
import { staffAccess } from '../access';
import type { StaffMember } from '../types';

interface StaffTableProps {
  staffMembers: StaffMember[];
  isLoading: boolean;
  onSelectMember: (member: StaffMember) => void;
  onToggleStatus?: (member: StaffMember) => void;
  selectedIds?: Set<string>;
  onToggleSelect?: (memberId: string) => void;
  onSelectAll?: (ids: string[]) => void;
}

export function StaffTable({
  staffMembers,
  isLoading,
  onSelectMember,
  onToggleStatus,
  selectedIds,
  onToggleSelect,
  onSelectAll,
}: StaffTableProps) {
  const { allowed: canManageRoles } = useCapability(staffAccess.manageRoles);
  const { allowed: canDelete } = useCapability(staffAccess.delete);

  const { data: businessMembers = [] } = useBusinessMembers(undefined, { enabled: canManageRoles });
  const { data: roles = [] } = useBusinessRoles(undefined, { enabled: canManageRoles });
  const assignRoleMutation = useAssignMemberRole();

  const assignableRoles = useMemo(
    () => roles.filter((r) => !r.isSystem || r.name.toLowerCase() !== 'owner'),
    [roles],
  );

  const membersMap = useMemo(() => {
    const map = new Map<string, (typeof businessMembers)[number]>();
    for (const m of businessMembers) {
      map.set(m.id, m);
    }
    return map;
  }, [businessMembers]);

  async function handleAssignRole(
    member: StaffMember,
    roleId: string,
    roleName: string,
    currentRoleId?: string,
  ) {
    if (roleId === currentRoleId) return;
    try {
      const bMember = membersMap.get(member.businessMemberId);
      if (bMember?.roleName.toLowerCase() === 'owner') {
        toast.error(
          'The business Owner role cannot be changed here. Use Transfer Ownership instead.',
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
    <Card className="overflow-hidden p-0 border-border bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border bg-surface-faded/60 text-muted-foreground">
              {onToggleSelect && (
                <th className="w-10 py-3 pl-4 pr-1">
                  <Checkbox
                    checked={staffMembers.length > 0 && selectedIds?.size === staffMembers.length}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        onSelectAll?.(staffMembers.map((m) => m.id));
                      } else {
                        onSelectAll?.([]);
                      }
                    }}
                    aria-label="Select all team members"
                  />
                </th>
              )}
              <th className="py-3 px-4 font-semibold">Team member</th>
              <th className="py-3 px-4 font-semibold">Permission role</th>
              <th className="py-3 px-4 font-semibold">Employment</th>
              <th className="py-3 px-4 font-semibold">Auto-assignment</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading
              ? [...Array(4)].map((_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: loading skeleton
                  <tr key={i} className="animate-pulse">
                    <td colSpan={onToggleSelect ? 7 : 6} className="py-4 px-4">
                      <div className="h-6 bg-gray-100 rounded-sm" />
                    </td>
                  </tr>
                ))
              : staffMembers.map((member) => {
                  const initials =
                    member.displayName
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((w: string) => w[0])
                      .join('')
                      .toUpperCase() || 'ST';

                  const bMember = membersMap.get(member.businessMemberId);
                  const currentRoleId = bMember?.roleId;
                  const currentRoleName = bMember?.roleName || 'Staff';
                  const isSelected = Boolean(selectedIds?.has(member.id));

                  return (
                    <tr
                      key={member.id}
                      onClick={() => onSelectMember(member)}
                      className={`group hover:bg-surface-faded/80 cursor-pointer transition-colors select-none ${
                        isSelected ? 'bg-surface-faded/50' : ''
                      }`}
                    >
                      {onToggleSelect && (
                        <td className="w-10 py-3 pl-4 pr-1">
                          <Checkbox
                            checked={isSelected}
                            onClick={(e) => e.stopPropagation()}
                            onCheckedChange={() => onToggleSelect(member.id)}
                            aria-label={`Select ${member.displayName}`}
                          />
                        </td>
                      )}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-faded border border-primary/50 text-primary font-bold text-xs shadow-sm">
                            {initials}
                          </div>
                          <div>
                            <p className="font-bold text-primary group-hover:underline">
                              {member.displayName}
                            </p>
                            <p className="text-2xs text-muted-foreground">
                              {member.jobTitle ? `${member.jobTitle} • ` : ''}
                              {member.email || 'Schedule only'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Permission Role Column */}
                      <td className="py-3 px-4">
                        {currentRoleName.toLowerCase() === 'owner' ? (
                          <div
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-xs font-semibold border border-warning/40 bg-surface-faded text-primary max-w-[170px] truncate"
                            title="Sole Account Owner"
                          >
                            <Crown className="h-3 w-3 text-warning shrink-0" />
                            <span className="truncate">Owner</span>
                          </div>
                        ) : canManageRoles ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                onClick={(e) => e.stopPropagation()}
                                disabled={assignRoleMutation.isPending}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-xs font-medium border border-border bg-surface hover:bg-surface-faded cursor-pointer transition-colors max-w-[170px] truncate"
                                title="Click to change permission role"
                              >
                                <Shield className="h-3 w-3 text-muted-foreground shrink-0" />
                                <span className="font-semibold text-primary truncate">
                                  {currentRoleName}
                                </span>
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
                                      onClick={() =>
                                        handleAssignRole(member, r.id, r.name, currentRoleId)
                                      }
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
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-xs font-medium border border-border bg-surface-faded max-w-[170px] truncate">
                            <Shield className="h-3 w-3 text-muted-foreground shrink-0" />
                            <span className="font-semibold text-primary truncate">
                              {currentRoleName}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 text-muted-foreground capitalize">
                        {member.employmentType.replace('_', ' ')}
                      </td>

                      <td className="py-3 px-4 text-muted-foreground">
                        {member.excludeFromAutoAssignment ? 'Disabled' : 'Enabled'}
                      </td>

                      <td className="py-3 px-4">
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
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {member.status === 'inactive' && onToggleStatus && canDelete && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleStatus(member);
                              }}
                              className="text-2xs h-7 px-2.5 rounded-btn text-primary border-border hover:bg-surface-faded gap-1 cursor-pointer"
                              title="Reactivate team member"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Reactivate</span>
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectMember(member);
                            }}
                            className="text-xs text-primary group-hover:translate-x-0.5 transition-transform h-7 px-2 cursor-pointer"
                          >
                            <span>View</span>
                            <ChevronRight className="h-3.5 w-3.5 ml-1" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
