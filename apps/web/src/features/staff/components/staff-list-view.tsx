'use client';

import { Button, Input } from '@salon/ui';
import { AlertCircle, RefreshCw, Search, SlidersHorizontal } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useCapability } from '@/features/rbac';
import { staffAccess } from '../access';
import { useDeactivateStaffMember, useReactivateStaffMember, useStaffMembers } from '../hooks';
import type { StaffMember } from '../types';
import { StaffBulkActionBar } from './staff-bulk-action-bar';
import { StaffBulkRoleDialog } from './staff-bulk-role-dialog';
import { StaffCard } from './staff-card';
import { StaffDetailDrawer } from './staff-detail-drawer';
import { StaffEmptyState } from './staff-empty-state';
import {
  DEFAULT_STAFF_FILTERS,
  type StaffFilterState,
  StaffFiltersSheet,
} from './staff-filters-sheet';
import { StaffListHeader } from './staff-list-header';
import { StaffStatusTabs } from './staff-status-tabs';
import { StaffTable } from './staff-table';

export function StaffListView() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusTab, setStatusTab] = useState<'active' | 'inactive'>('active');
  const [filters, setFilters] = useState<StaffFilterState>(DEFAULT_STAFF_FILTERS);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkRoleOpen, setIsBulkRoleOpen] = useState(false);

  const { allowed: canInviteStaff } = useCapability(staffAccess.invite);
  const { allowed: canManageRoles } = useCapability(staffAccess.manageRoles);
  const { data: staffMembers = [], isLoading, isError, error, refetch } = useStaffMembers();
  const deactivateMutation = useDeactivateStaffMember();
  const reactivateMutation = useReactivateStaffMember();

  function handleToggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleSelectAll(ids: string[]) {
    setSelectedIds(new Set(ids));
  }

  function handleClearSelection() {
    setSelectedIds(new Set());
  }

  const activeCount = useMemo(
    () => staffMembers.filter((m) => m.status === 'active').length,
    [staffMembers],
  );
  const archivedCount = useMemo(
    () => staffMembers.filter((m) => m.status === 'inactive').length,
    [staffMembers],
  );

  async function handleToggleStatus(member: StaffMember) {
    try {
      if (member.status === 'active') {
        const isOwner = member.roleName?.toLowerCase() === 'owner';
        if (isOwner) {
          toast.error('The business owner cannot be deactivated. Transfer ownership first.');
          return;
        }
        await deactivateMutation.mutateAsync(member.id);
        toast.success(
          `"${member.displayName}" archived. You can find them under the Archived tab.`,
        );
      } else {
        await reactivateMutation.mutateAsync(member.id);
        toast.success(`"${member.displayName}" reactivated.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update member status');
    }
  }

  const selectedMembers = useMemo(
    () => staffMembers.filter((m) => selectedIds.has(m.id)),
    [staffMembers, selectedIds],
  );

  // Active filters count badge
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.sortBy !== 'name_asc') count += 1;
    if (filters.types.length > 0) count += filters.types.length;
    if (filters.statuses.length > 0) count += filters.statuses.length;
    return count;
  }, [filters]);

  // Filter & sort staff members
  const filteredStaff = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    const list = staffMembers.filter((m) => {
      // 1. Search term match
      if (term) {
        const matchesName = m.displayName.toLowerCase().includes(term);
        const matchesJob = m.jobTitle?.toLowerCase().includes(term);
        if (!matchesName && !matchesJob) return false;
      }

      // 2. Status filter
      if (filters.statuses.length > 0) {
        if (!filters.statuses.includes(m.status as 'active' | 'inactive' | 'terminated')) {
          return false;
        }
      } else {
        // Default scope matching tab (Active vs Archived)
        if (statusTab === 'active' && m.status !== 'active') return false;
        if (statusTab === 'inactive' && m.status !== 'inactive') return false;
      }

      // 3. Type filter (bookable vs non-bookable)
      if (filters.types.length > 0) {
        const isBookable = !m.excludeFromAutoAssignment;
        const matchesBookable = filters.types.includes('bookable') && isBookable;
        const matchesNonBookable = filters.types.includes('non_bookable') && !isBookable;
        if (!matchesBookable && !matchesNonBookable) return false;
      }

      return true;
    });

    // 4. Sort
    switch (filters.sortBy) {
      case 'name_asc':
        return [...list].sort((a, b) => a.displayName.localeCompare(b.displayName));
      case 'name_desc':
        return [...list].sort((a, b) => b.displayName.localeCompare(a.displayName));
      case 'oldest':
        return [...list].sort((a, b) => {
          const dateA = a.hireDate || a.createdAt || '';
          const dateB = b.hireDate || b.createdAt || '';
          return dateA.localeCompare(dateB);
        });
      case 'newest':
        return [...list].sort((a, b) => {
          const dateA = a.hireDate || a.createdAt || '';
          const dateB = b.hireDate || b.createdAt || '';
          return dateB.localeCompare(dateA);
        });
      default:
        return list;
    }
  }, [staffMembers, searchTerm, filters, statusTab]);

  function handleSelectMember(member: StaffMember) {
    setSelectedMemberId(member.id);
  }

  function handleClearFilters() {
    setSearchTerm('');
    setFilters(DEFAULT_STAFF_FILTERS);
  }

  const isFiltered = Boolean(searchTerm.trim() || activeFiltersCount > 0);

  return (
    <div className="space-y-5">
      <StaffListHeader
        totalCount={filteredStaff.length}
        canInviteStaff={canInviteStaff}
        onOpenFilters={() => setIsFiltersOpen(true)}
      />

      <StaffStatusTabs
        activeTab={statusTab}
        onSelectTab={setStatusTab}
        activeCount={activeCount}
        archivedCount={archivedCount}
      />

      {/* 3. SEARCH & FILTERS TOOLBAR */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="Search team members"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-10 text-xs rounded-input bg-surface border-border"
          />
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => setIsFiltersOpen(true)}
          className={`h-10 px-3.5 rounded-btn text-xs font-semibold gap-2 border-border hover:bg-surface-faded cursor-pointer shrink-0 ${
            activeFiltersCount > 0
              ? 'border-primary text-primary bg-surface-faded'
              : 'text-gray-700'
          }`}
          aria-label="Filter team members"
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span className="hidden sm:inline">Filters</span>
          {activeFiltersCount > 0 && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground text-2xs font-bold">
              {activeFiltersCount}
            </span>
          )}
        </Button>
      </div>

      {/* 4. ERROR STATE */}
      {isError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-card border border-danger/30 bg-danger-subtle p-4 text-xs text-danger animate-step-enter"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-danger" />
            <span>{error instanceof Error ? error.message : 'Failed to load team members.'}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="border-danger/30 text-danger hover:bg-danger-subtle gap-1.5 shrink-0 rounded-btn"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {/* 5. CONTENT AREA */}
      {!isLoading && !isError && filteredStaff.length === 0 ? (
        <StaffEmptyState
          isFiltered={isFiltered}
          isArchivedTab={statusTab === 'inactive'}
          onAddTeamMember={
            canInviteStaff && statusTab === 'active'
              ? () => router.push('/partner/team/new')
              : undefined
          }
          onClearFilters={handleClearFilters}
        />
      ) : (
        <>
          {/* MOBILE VIEW (< md:): Stacked Cards */}
          <div className="md:hidden space-y-2.5">
            {isLoading
              ? [...Array(3)].map((_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: loading skeleton
                  <div key={i} className="h-20 bg-gray-100 rounded-card animate-pulse" />
                ))
              : filteredStaff.map((member) => (
                  <StaffCard
                    key={member.id}
                    member={member}
                    onSelect={handleSelectMember}
                    onToggleStatus={handleToggleStatus}
                    onEditServices={() => router.push(`/partner/team/${member.id}?tab=services`)}
                    onEditSchedule={() => router.push(`/partner/team/${member.id}?tab=shifts`)}
                    isSelected={selectedIds.has(member.id)}
                    onToggleSelect={handleToggleSelect}
                  />
                ))}
          </div>

          {/* DESKTOP VIEW (≥ md:): Structured Table */}
          <div className="hidden md:block">
            <StaffTable
              staffMembers={filteredStaff}
              isLoading={isLoading}
              onSelectMember={handleSelectMember}
              onToggleStatus={handleToggleStatus}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onSelectAll={handleSelectAll}
            />
          </div>
        </>
      )}

      {/* 6. FILTERS SIDE SHEET */}
      <StaffFiltersSheet
        isOpen={isFiltersOpen}
        onClose={() => setIsFiltersOpen(false)}
        filters={filters}
        onApplyFilters={(newFilters) => setFilters(newFilters)}
        onResetFilters={() => setFilters(DEFAULT_STAFF_FILTERS)}
      />

      {/* 7. TEAM MEMBER DETAILS SIDE DRAWER */}
      <StaffDetailDrawer
        staffMemberId={selectedMemberId}
        isOpen={Boolean(selectedMemberId)}
        onClose={() => setSelectedMemberId(null)}
        onEdit={(memberId) => router.push(`/partner/team/${memberId}`)}
      />

      {/* 8. BULK ACTIONS */}
      {canManageRoles && (
        <>
          <StaffBulkActionBar
            selectedCount={selectedIds.size}
            onOpenAssignRole={() => setIsBulkRoleOpen(true)}
            onClearSelection={handleClearSelection}
          />

          <StaffBulkRoleDialog
            isOpen={isBulkRoleOpen}
            onClose={() => setIsBulkRoleOpen(false)}
            selectedMembers={selectedMembers}
            onSuccess={handleClearSelection}
          />
        </>
      )}
    </div>
  );
}
