'use client';

import { Checkbox, Input } from '@salon/ui';
import { Loader2, Search, User } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useStaffMembers } from '@/features/staff/hooks';
import { useBusinessMembers } from '../hooks';
import type { Role } from '../types';

interface RoleWizardMembersStepProps {
  roles: Role[];
  selectedMemberIds: string[];
  isSelectionLocked: boolean;
  onToggleMember: (memberId: string) => void;
}

export function RoleWizardMembersStep({
  roles,
  selectedMemberIds,
  isSelectionLocked,
  onToggleMember,
}: RoleWizardMembersStepProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const { data: staffMembers = [], isLoading, isError, error, refetch } = useStaffMembers();

  const { data: businessMembers = [] } = useBusinessMembers();

  const businessMemberMap = useMemo(() => {
    const map = new Map<string, (typeof businessMembers)[number]>();
    for (const b of businessMembers) {
      map.set(b.id, b);
    }
    return map;
  }, [businessMembers]);

  const selectedSet = useMemo(() => new Set(selectedMemberIds), [selectedMemberIds]);

  // Map roles by ID to display their assigned role name
  const _roleNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of roles) {
      map.set(r.id, r.name);
    }
    return map;
  }, [roles]);

  // Filter staff by search
  const filteredStaff = useMemo(() => {
    if (!searchQuery.trim()) return staffMembers;
    const q = searchQuery.toLowerCase();
    return staffMembers.filter(
      (s) => s.displayName.toLowerCase().includes(q) || s.jobTitle?.toLowerCase().includes(q),
    );
  }, [staffMembers, searchQuery]);

  return (
    <div className="max-w-xl mx-auto py-8 sm:py-12 space-y-8 animate-fade-in">
      {/* Step Header */}
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-primary">
          Choose team members
        </h1>
        <p className="text-sm text-muted-foreground">
          Select the team members you want assigned to this permission role
        </p>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          placeholder="Search team members…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9 h-11 text-sm rounded-input"
        />
      </div>

      {/* Team Members List */}
      <div className="space-y-2">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <p className="text-xs text-muted-foreground">Loading team members…</p>
          </div>
        ) : isError ? (
          <div className="rounded-card border border-danger/30 bg-danger/5 p-6 text-center space-y-3">
            <p className="text-xs text-muted-foreground">
              {error instanceof Error ? error.message : 'Failed to load team members.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="text-xs font-semibold text-primary underline underline-offset-2 cursor-pointer"
            >
              Try again
            </button>
          </div>
        ) : filteredStaff.length === 0 ? (
          <div className="rounded-card border border-dashed border-border p-8 text-center text-xs text-muted-foreground bg-surface-faded/20">
            {searchQuery.trim()
              ? 'No team members match your search.'
              : 'No team members in this workspace yet.'}
          </div>
        ) : (
          <div className="rounded-card border border-border bg-surface divide-y divide-border overflow-hidden shadow-sm">
            {filteredStaff.map((member) => {
              const isSelected = selectedSet.has(member.businessMemberId);
              const bMember = businessMemberMap.get(member.businessMemberId);
              const currentRoleName = bMember?.roleName || member.jobTitle || 'Team member';

              const initials = member.displayName
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase();

              return (
                <label
                  key={member.id}
                  htmlFor={`member-${member.id}`}
                  className="p-3.5 sm:p-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-surface-faded/50 transition-colors select-none"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Checkbox */}
                    <Checkbox
                      id={`member-${member.id}`}
                      checked={isSelected}
                      disabled={isSelectionLocked}
                      onCheckedChange={() => onToggleMember(member.businessMemberId)}
                      aria-label={`Select ${member.displayName}`}
                    />

                    {/* Avatar with colored ring matching Fresha */}
                    <div className="relative h-10 w-10 rounded-full shrink-0 flex items-center justify-center font-bold text-xs border-2 border-primary/40 bg-surface-faded text-primary">
                      {initials || <User className="h-4 w-4" />}
                    </div>

                    {/* Name and Current Role */}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-primary truncate">
                        {member.displayName}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">{currentRoleName}</p>
                    </div>
                  </div>

                  {/* Status Indicator */}
                  <span className="text-xs font-medium text-muted-foreground shrink-0 px-2.5 py-0.5 rounded-pill bg-surface-faded border border-border/50">
                    {isSelected ? 'Selected' : currentRoleName}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
