'use client';

import { Badge, Button, Checkbox, Input } from '@salon/ui';
import { useQueries } from '@tanstack/react-query';
import { CheckSquare, Search, Square, UserPlus, Users } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useActiveBusiness } from '@/features/business/context';
import { useCapability } from '@/features/rbac';
import { fetchStaffMemberDetails, type StaffMember } from '@/features/staff/api';
import {
  staffKeys,
  useAssignServiceToStaff,
  useStaffMembers,
  useUnassignServiceFromStaff,
} from '@/features/staff/hooks';
import { serviceAccess } from '../../access';

interface ServiceTeamTabProps {
  serviceId?: string;
  selectedStaffIds: Set<string>;
  onToggleStaff: (staffMemberId: string) => void;
  onSelectAllStaff: (staffIds: string[]) => void;
  onClearStaff: () => void;
  isEditing: boolean;
}

export function ServiceTeamTab({
  serviceId,
  selectedStaffIds,
  onToggleStaff,
  onSelectAllStaff,
  onClearStaff,
  isEditing,
}: ServiceTeamTabProps) {
  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id ?? null;
  const [searchTerm, setSearchTerm] = useState('');

  const { allowed: canAssignTeam } = useCapability(serviceAccess.assignTeam);

  const { data: staffMembers = [], isLoading: isLoadingStaff } = useStaffMembers({
    enabled: canAssignTeam,
  });

  const assignMutation = useAssignServiceToStaff();
  const unassignMutation = useUnassignServiceFromStaff();

  // In edit mode, inspect each staff member's allocations
  const staffDetailsQueries = useQueries({
    queries: (staffMembers ?? []).map((m) => ({
      queryKey: staffKeys.detail(businessId, m.id),
      queryFn: ({ signal }: { signal: AbortSignal }) => {
        if (!businessId) throw new Error('Missing businessId');
        return fetchStaffMemberDetails(businessId, m.id, signal);
      },
      enabled: Boolean(businessId && isEditing && serviceId && canAssignTeam),
      staleTime: 30 * 1000,
    })),
  });

  const isLoadingDetails = isEditing && staffDetailsQueries.some((q) => q.isLoading);

  const assignedStaffIds = useMemo(() => {
    if (!isEditing || !serviceId) return selectedStaffIds;
    const ids = new Set<string>();
    for (const q of staffDetailsQueries) {
      if (q.data) {
        const hasService = (q.data.serviceAssignments ?? []).some((a) => a.serviceId === serviceId);
        if (hasService) ids.add(q.data.id);
      }
    }
    return ids;
  }, [isEditing, serviceId, selectedStaffIds, staffDetailsQueries]);

  const filteredStaff = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return staffMembers;
    return staffMembers.filter(
      (m) => m.displayName.toLowerCase().includes(q) || m.jobTitle?.toLowerCase().includes(q),
    );
  }, [staffMembers, searchTerm]);

  async function handleToggle(staffMember: StaffMember) {
    if (!isEditing || !serviceId) {
      onToggleStaff(staffMember.id);
      return;
    }

    try {
      if (assignedStaffIds.has(staffMember.id)) {
        await unassignMutation.mutateAsync({
          staffMemberId: staffMember.id,
          serviceId,
        });
        toast.success(`Removed "${staffMember.displayName}" from this service`);
      } else {
        await assignMutation.mutateAsync({
          staffMemberId: staffMember.id,
          payload: { serviceId, isBookable: true },
        });
        toast.success(`Assigned "${staffMember.displayName}" to this service`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update team assignment');
    }
  }

  const isPending = assignMutation.isPending || unassignMutation.isPending;
  const allFilteredSelected =
    filteredStaff.length > 0 && filteredStaff.every((m) => assignedStaffIds.has(m.id));

  function handleSelectAllToggle() {
    if (allFilteredSelected) {
      onClearStaff();
    } else {
      onSelectAllStaff(filteredStaff.map((m) => m.id));
    }
  }

  if (!canAssignTeam) {
    return (
      <div className="rounded-card border border-border bg-surface p-8 text-center space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-faded text-muted-foreground border border-border">
          <Users className="h-6 w-6 text-primary" />
        </div>
        <h3 className="text-base font-bold text-primary">Team Assignment Restricted</h3>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          Assigning team members to treatments requires staff management permissions. Your changes
          to basic service details, pricing, and durations can still be updated.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-primary flex items-center gap-2">
            <Users className="h-5 w-5" />
            <span>Team members</span>
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Select team members who are qualified and available to perform this treatment service.
          </p>
        </div>

        {staffMembers.length > 1 && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            {!isEditing && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSelectAllToggle}
                className="rounded-btn text-xs font-semibold h-8 px-3 gap-1.5 border-border hover:bg-surface-faded cursor-pointer"
              >
                {allFilteredSelected ? (
                  <>
                    <CheckSquare className="h-3.5 w-3.5" />
                    <span>Deselect all</span>
                  </>
                ) : (
                  <>
                    <Square className="h-3.5 w-3.5" />
                    <span>Select all</span>
                  </>
                )}
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Search Input */}
      {staffMembers.length > 4 && (
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter team members…"
            className="pl-9 h-9 text-xs rounded-input"
          />
        </div>
      )}

      {/* Staff List */}
      {isLoadingStaff || isLoadingDetails ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-20 bg-surface-faded rounded-card" />
          <div className="h-20 bg-surface-faded rounded-card" />
          <div className="h-20 bg-surface-faded rounded-card" />
        </div>
      ) : staffMembers.length === 0 ? (
        <div className="rounded-card border border-border bg-surface p-8 text-center space-y-3 shadow-sm">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-faded mx-auto text-muted-foreground">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-primary">No team members added</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              Add team members under the Team section to allocate them to your salon services.
            </p>
          </div>
          <Button
            asChild
            size="sm"
            className="rounded-btn text-xs font-semibold h-8 px-4 bg-primary text-primary-foreground gap-1.5 cursor-pointer"
          >
            <Link href="/partner/team/new">
              <UserPlus className="h-3.5 w-3.5" />
              <span>Add team member</span>
            </Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredStaff.map((member) => {
            const isAssigned = assignedStaffIds.has(member.id);
            const initials = member.displayName
              .split(' ')
              .map((n) => n[0])
              .slice(0, 2)
              .join('')
              .toUpperCase();

            return (
              <label
                key={member.id}
                htmlFor={`team-assign-${member.id}`}
                className={`flex items-center justify-between p-3.5 sm:p-4 rounded-card border transition-colors cursor-pointer select-none ${
                  isAssigned
                    ? 'border-primary/40 bg-surface shadow-sm'
                    : 'border-border bg-surface-faded/40 hover:bg-surface-faded/70'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Checkbox
                    id={`team-assign-${member.id}`}
                    checked={isAssigned}
                    disabled={isPending}
                    onCheckedChange={() => !isPending && handleToggle(member)}
                    aria-label={`Assign to ${member.displayName}`}
                  />

                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-faded border border-border text-xs font-bold text-primary">
                    {initials || 'ST'}
                  </div>

                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-primary truncate">
                        {member.displayName}
                      </p>
                      <Badge
                        variant={member.status === 'active' ? 'outline' : 'secondary'}
                        className="text-2xs"
                      >
                        {member.status === 'active' ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    {member.jobTitle && (
                      <p className="text-xs text-muted-foreground truncate">{member.jobTitle}</p>
                    )}
                  </div>
                </div>

                <span className="text-xs font-semibold text-muted-foreground shrink-0 pl-2">
                  {isAssigned ? 'Assigned' : 'Not assigned'}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
