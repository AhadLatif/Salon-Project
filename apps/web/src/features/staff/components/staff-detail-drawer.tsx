'use client';

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@salon/ui';
import { ChevronDown, Crown, Pencil, UserCheck, UserX, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ConfirmActionDialog } from '@/components/layout/confirm-action-dialog';
import {
  DetailDrawerErrorState,
  DetailRefreshBanner,
} from '@/components/layout/detail-drawer-error-state';
import { useBusinessMembers, useCapability } from '@/features/rbac';
import { staffAccess } from '../access';
import { useStaffMemberDetails } from '../hooks';
import type { DetailTab } from '../types';
import { StaffDetailTabs } from './staff-detail-tabs';
import { TransferOwnershipDialog } from './transfer-ownership-dialog';
import { useStaffStatusToggle } from './use-staff-status-toggle';

const DETAIL_TABS: Array<{ id: DetailTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'personal', label: 'Personal' },
  { id: 'workspace', label: 'Workspace' },
  { id: 'pay', label: 'Pay' },
];

interface StaffDetailDrawerProps {
  staffMemberId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (memberId: string) => void;
}

export function StaffDetailDrawer({
  staffMemberId,
  isOpen,
  onClose,
  onEdit,
}: StaffDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [isTransferDialogOpen, setIsTransferDialogOpen] = useState(false);

  const {
    data: member,
    isLoading,
    isError: isMemberError,
    error: memberError,
    refetch: refetchMember,
  } = useStaffMemberDetails(staffMemberId);

  const { allowed: canUpdate } = useCapability(staffAccess.editBasics);
  const { allowed: canDelete } = useCapability(staffAccess.delete);
  const { allowed: canManageRoles, isOwner } = useCapability(staffAccess.manageRoles);
  const { allowed: canManageWages } = useCapability(staffAccess.manageWages);

  const visibleTabs = useMemo(() => {
    return DETAIL_TABS.filter((tab) => tab.id !== 'pay' || canManageWages);
  }, [canManageWages]);

  useEffect(() => {
    if (activeTab === 'pay' && !canManageWages) {
      setActiveTab('overview');
    }
  }, [activeTab, canManageWages]);

  const { data: businessMembers } = useBusinessMembers(undefined, { enabled: canManageRoles });
  const bMember = businessMembers?.find((bm) => bm.id === member?.businessMemberId);
  const isOwnerMember = bMember?.roleName?.toLowerCase() === 'owner';

  const {
    isDeactivateDialogOpen,
    setIsDeactivateDialogOpen,
    deactivateError,
    isDeactivating,
    isTogglingStatus,
    requestToggleStatus,
    confirmDeactivate,
  } = useStaffStatusToggle({
    staffMemberId,
    member,
    isOwnerMember,
    deactivatedMessage: 'Team member archived. You can find them under the Archived tab.',
  });

  const initials = member?.displayName
    ? member.displayName
        .split(' ')
        .filter(Boolean)
        .map((p) => p[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'TM';

  return (
    <>
      <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          side="right"
          hideCloseButton
          className="w-full max-w-2xl lg:max-w-3xl p-0 flex flex-col bg-surface shadow-lg border-l border-border"
        >
          <SheetTitle className="sr-only">
            {member ? `${member.displayName} details` : 'Team member details'}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Detailed profile, allocated services, locations, and pay schedule.
          </SheetDescription>

          {/* 1. Desktop Backdrop Floating Close Button (Outside Left of Sheet) */}
          <div className="hidden md:flex absolute -left-12 top-5 z-50">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              title="Close"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-primary shadow-md hover:bg-surface-faded border border-border interactive-press-icon cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 2. Mobile Clean Top-Right Close Button (< md:) */}
          <div className="flex md:hidden absolute right-3.5 top-3.5 z-50">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded interactive-press-icon cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* 3. Responsive 2-Column Body */}
          <div className="flex-1 flex flex-col md:flex-row h-full overflow-hidden">
            {/* Left Column: Identity & Vertical Navigation */}
            <div className="w-full md:w-60 lg:w-64 border-b md:border-b-0 md:border-r border-border p-6 flex flex-col gap-6 shrink-0 bg-surface">
              {isLoading && !member ? (
                <div className="animate-pulse space-y-3">
                  <div className="h-14 w-14 rounded-full bg-gray-100" />
                  <div className="h-5 w-32 bg-gray-100 rounded-input" />
                </div>
              ) : member ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3 pr-8 md:pr-0">
                    <div className="min-w-0">
                      <h2 className="text-xl font-bold text-primary truncate">
                        {member.displayName}
                      </h2>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {member.jobTitle || 'Team Member'}
                      </p>
                    </div>
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-surface-faded border-2 border-primary text-primary font-bold text-base shadow-sm">
                      {initials}
                    </div>
                  </div>

                  {(canDelete || (isOwner && isOwnerMember)) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-btn text-xs font-semibold h-8 px-3 gap-1.5 border-border hover:bg-surface-faded interactive-press-subtle"
                        >
                          <span>Actions</span>
                          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-52">
                        {isOwner && isOwnerMember && (
                          <DropdownMenuItem
                            onClick={() => setIsTransferDialogOpen(true)}
                            className="cursor-pointer gap-2 text-xs"
                          >
                            <Crown className="h-3.5 w-3.5 text-primary" />
                            <span>Transfer ownership</span>
                          </DropdownMenuItem>
                        )}
                        {canDelete && (
                          <DropdownMenuItem
                            onClick={requestToggleStatus}
                            disabled={
                              isTogglingStatus || (member.status === 'active' && isOwnerMember)
                            }
                            className="cursor-pointer gap-2 text-xs"
                            title={
                              member.status === 'active' && isOwnerMember
                                ? 'The business owner cannot be deactivated'
                                : undefined
                            }
                          >
                            {member.status === 'active' ? (
                              <>
                                <UserX className="h-3.5 w-3.5 text-danger" />
                                <span
                                  className={
                                    isOwnerMember ? 'text-muted-foreground' : 'text-danger'
                                  }
                                >
                                  {isOwnerMember
                                    ? 'Owner cannot be deactivated'
                                    : 'Deactivate member'}
                                </span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5 text-success" />
                                <span>Reactivate member</span>
                              </>
                            )}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              ) : null}

              <nav className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-visible pb-1 md:pb-0 scrollbar-none select-none">
                {visibleTabs.map((tab) => {
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center px-3.5 py-1.5 md:py-2.5 rounded-pill md:rounded-input text-xs font-semibold cursor-pointer select-none text-left shrink-0 whitespace-nowrap transition-colors duration-150 ${
                        isSelected
                          ? 'bg-primary text-primary-foreground font-bold shadow-sm md:bg-surface-faded md:text-primary'
                          : 'text-muted-foreground hover:text-primary bg-surface-faded/60 border border-border/40 md:border-transparent md:bg-transparent hover:bg-surface-faded'
                      }`}
                    >
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Right Column: Tab Content */}
            <div className="flex-1 flex flex-col h-full overflow-hidden bg-surface">
              <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
                <h3 className="text-lg font-bold text-primary capitalize">{activeTab}</h3>

                {member && canUpdate && (
                  <Button
                    type="button"
                    onClick={() => onEdit(member.id)}
                    className="rounded-btn text-xs font-semibold h-8 px-3.5 gap-1.5 bg-primary text-primary-foreground hover:bg-gray-800 interactive-press-btn cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit member</span>
                  </Button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {isLoading && !member ? (
                  <div className="animate-pulse space-y-4">
                    <div className="h-28 bg-gray-100 rounded-input" />
                    <div className="h-40 bg-gray-100 rounded-input" />
                  </div>
                ) : !member ? (
                  <DetailDrawerErrorState
                    error={memberError}
                    entityLabel="team member"
                    onRetry={() => refetchMember()}
                    onClose={onClose}
                  />
                ) : (
                  <>
                    {isMemberError && (
                      <DetailRefreshBanner
                        error={memberError}
                        entityLabel="team member"
                        onRetry={() => refetchMember()}
                      />
                    )}
                    <StaffDetailTabs activeTab={activeTab} member={member} onEdit={onEdit} />
                  </>
                )}
              </div>
            </div>
          </div>

          <TransferOwnershipDialog
            isOpen={isTransferDialogOpen}
            onClose={() => setIsTransferDialogOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <ConfirmActionDialog
        open={isDeactivateDialogOpen}
        onOpenChange={setIsDeactivateDialogOpen}
        title={`Deactivate ${member?.displayName || 'this team member'}?`}
        description="Deactivated team members stop accepting new calendar bookings and move to the Archived tab. Their historical appointments and records are preserved."
        confirmLabel="Deactivate member"
        pendingLabel="Deactivating…"
        isPending={isDeactivating}
        errorMessage={deactivateError}
        onConfirm={confirmDeactivate}
      />
    </>
  );
}
