'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ConfirmActionDialog } from '@/components/layout/confirm-action-dialog';
import {
  DetailDrawerErrorState,
  DetailRefreshBanner,
} from '@/components/layout/detail-drawer-error-state';
import { EditorUnsavedChangesDialog } from '@/components/layout/editor-unsaved-changes-dialog';
import { useBranches } from '@/features/branches';
import { useAssignMemberRole, useBusinessMembers, useCapability } from '@/features/rbac';
import { resolveEditorCloseDecision } from '@/lib/form-draft';
import { staffAccess } from '../access';
import { StaffApiError } from '../api';
import {
  useAssignServiceToStaff,
  useAssignStaffToBranch,
  useCreateStaffMember,
  useStaffMemberDetails,
  useUnassignServiceFromStaff,
  useUnassignStaffFromBranch,
} from '../hooks';
import { StaffEditorFormPanels } from './staff-editor-form-panels';
import { StaffEditorHeader } from './staff-editor-header';
import { StaffEditorMobileBar } from './staff-editor-mobile-bar';
import { StaffEditorMobileTabs } from './staff-editor-mobile-tabs';
import {
  DEFAULT_STAFF_VALUES,
  type StaffProfileFormValues,
  staffFormSchema,
} from './staff-editor-schema';
import {
  type EditorTab,
  StaffEditorSidebar,
  VALID_STAFF_EDITOR_TABS,
} from './staff-editor-sidebar';
import { StaffSyncPartialError, syncStaffMember } from './staff-editor-sync';
import { useStaffEditorDraft } from './use-staff-editor-draft';
import { useStaffStatusToggle } from './use-staff-status-toggle';

interface StaffEditorViewProps {
  staffMemberId?: string;
}

export function StaffEditorView({ staffMemberId }: StaffEditorViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const formRef = useRef<HTMLFormElement>(null);

  const [reconciledStaffId, setReconciledStaffId] = useState<string | undefined>(undefined);
  const effectiveStaffId = staffMemberId ?? reconciledStaffId;
  const isEditing = Boolean(effectiveStaffId);

  const initialTab = (searchParams.get('tab') as EditorTab) || 'profile';
  const [activeTab, setActiveTab] = useState<EditorTab>(
    VALID_STAFF_EDITOR_TABS.includes(initialTab) ? initialTab : 'profile',
  );

  const [isSubmittingForm, setIsSubmittingForm] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(true);
  const [isDiscardDialogOpen, setIsDiscardDialogOpen] = useState(false);

  useEffect(() => {
    router.prefetch('/partner/team');
  }, [router]);

  const { allowed: canUpdate } = useCapability(staffAccess.editBasics);
  const { allowed: canInvite } = useCapability(staffAccess.invite);
  const { allowed: canManageRoles } = useCapability(staffAccess.manageRoles);
  const { allowed: canManageWages } = useCapability(staffAccess.manageWages);
  const isReadOnly = isEditing ? !canUpdate : !canInvite;

  const {
    data: member,
    isLoading: isLoadingDetails,
    isError: isStaffError,
    error: staffError,
    refetch: refetchMember,
  } = useStaffMemberDetails(effectiveStaffId ?? null);
  const { data: branches } = useBranches();
  const { data: businessMembers } = useBusinessMembers(undefined, { enabled: canManageRoles });
  const assignRoleMutation = useAssignMemberRole();

  const currentBusinessMember = businessMembers?.find((m) => m.id === member?.businessMemberId);
  const currentRoleId = currentBusinessMember?.roleId || member?.roleId;
  const isOwnerMember =
    currentBusinessMember?.roleName?.toLowerCase() === 'owner' ||
    member?.roleName?.toLowerCase() === 'owner';

  const createMutation = useCreateStaffMember();
  const assignServiceMutation = useAssignServiceToStaff();
  const unassignServiceMutation = useUnassignServiceFromStaff();
  const assignBranchMutation = useAssignStaffToBranch();
  const unassignBranchMutation = useUnassignStaffFromBranch();

  const {
    isDeactivateDialogOpen,
    setIsDeactivateDialogOpen,
    deactivateError,
    isDeactivating,
    isTogglingStatus,
    requestToggleStatus,
    confirmDeactivate,
    updateMutation,
  } = useStaffStatusToggle({
    staffMemberId: effectiveStaffId,
    member,
    isOwnerMember,
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    setError,
    formState: { errors, isDirty: isFormDirty },
  } = useForm<StaffProfileFormValues>({
    resolver: zodResolver(staffFormSchema),
    mode: 'onBlur',
    defaultValues: DEFAULT_STAFF_VALUES,
  });

  const {
    selectedServiceIds,
    setSelectedServiceIds,
    selectedBranchIds,
    setSelectedBranchIds,
    primaryBranchId,
    setPrimaryBranchId,
    selectedRoleId,
    setSelectedRoleId,
    serverServiceIds,
    serverBranchIds,
    serverPrimaryBranchId,
    commitPersistedBaseline,
    areAssignmentsDirty,
  } = useStaffEditorDraft({
    isEditing,
    member,
    currentRoleId,
    defaultBranchId: branches?.[0]?.id,
    reset,
  });

  const isDirty = (isFormDirty || areAssignmentsDirty) && !isReadOnly;
  const isRouteEditBlocked = Boolean(staffMemberId) && (isLoadingDetails || !member);

  useEffect(() => {
    if (!isDirty || isSubmittingForm) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, isSubmittingForm]);

  function performClose() {
    setIsDiscardDialogOpen(false);
    setIsOpen(false);
    router.push('/partner/team');
  }

  function requestClose() {
    const decision = resolveEditorCloseDecision({
      isSubmitting: isSubmittingForm,
      isDirty,
      isReadOnly,
    });
    if (decision === 'block') return;
    if (decision === 'confirm-discard') {
      setIsDiscardDialogOpen(true);
      return;
    }
    performClose();
  }

  async function onSubmit(data: StaffProfileFormValues) {
    setIsSubmittingForm(true);
    setSyncError(null);
    try {
      const result = await syncStaffMember({
        data,
        isEditing,
        staffMemberId: effectiveStaffId,
        member,
        selectedRoleId: canManageRoles ? selectedRoleId : undefined,
        currentRoleId,
        selectedServiceIds,
        selectedBranchIds,
        primaryBranchId,
        serverServiceIds,
        serverBranchIds,
        serverPrimaryBranchId,
        createMutation,
        updateMutation,
        assignServiceMutation,
        unassignServiceMutation,
        assignBranchMutation,
        unassignBranchMutation,
        assignRoleMutation: canManageRoles ? assignRoleMutation : undefined,
      });

      commitPersistedBaseline({
        staffId: result.staffId,
        serviceIds: result.committedServiceIds,
        branchIds: result.committedBranchIds,
        primaryBranchId: result.committedPrimaryBranchId,
        roleId: result.committedRoleId,
      });

      toast.success(
        result.isNew
          ? `Team member "${result.displayName}" created successfully`
          : 'Team member profile updated successfully',
      );
      performClose();
    } catch (err) {
      if (err instanceof StaffSyncPartialError) {
        setReconciledStaffId(err.staffId);
        reset(data);
        commitPersistedBaseline({
          staffId: err.staffId,
          serviceIds: err.committedServiceIds,
          branchIds: err.committedBranchIds,
          primaryBranchId: err.committedPrimaryBranchId,
          roleId: err.committedRoleId,
        });
        setSyncError(err.message);
        toast.error(err.message);
        return;
      }
      if (err instanceof StaffApiError && err.details) {
        for (const [field, message] of Object.entries(err.details)) {
          if (field in data) {
            setError(field as keyof StaffProfileFormValues, { type: 'server', message });
          }
        }
        setActiveTab('profile');
      }
      const message = err instanceof Error ? err.message : 'Failed to save team member';
      setSyncError(message);
      toast.error(message);
    } finally {
      setIsSubmittingForm(false);
    }
  }

  const pageTitle = isEditing ? member?.displayName || 'Edit team member' : 'Add team member';

  return (
    <>
      <Sheet open={isOpen} onOpenChange={(open) => !open && requestClose()}>
        <SheetContent side="fullscreen" hideCloseButton className="p-0 border-0 bg-surface">
          <SheetTitle className="sr-only">{pageTitle}</SheetTitle>
          <SheetDescription className="sr-only">
            Configure team member details, services, locations, and settings.
          </SheetDescription>

          <StaffEditorHeader
            pageTitle={pageTitle}
            isEditing={isEditing}
            memberStatus={member?.status}
            isSubmitting={isSubmittingForm}
            isSubmitDisabled={isRouteEditBlocked}
            onSubmit={() => formRef.current?.requestSubmit()}
            onClose={requestClose}
            readOnly={isReadOnly}
          />

          <div className="lg:hidden px-4 py-2 border-b border-border bg-surface shrink-0">
            <StaffEditorMobileTabs
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              selectedServicesCount={selectedServiceIds.size}
              selectedBranchesCount={selectedBranchIds.size}
              canManageWages={canManageWages}
            />
          </div>

          <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-8">
            <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              <StaffEditorSidebar
                activeTab={activeTab}
                onSelectTab={setActiveTab}
                selectedServicesCount={selectedServiceIds.size}
                selectedBranchesCount={selectedBranchIds.size}
                isEditing={isEditing}
                member={member}
                onToggleStatus={requestToggleStatus}
                isTogglingStatus={isTogglingStatus}
                isOwnerMember={isOwnerMember}
                canManageWages={canManageWages}
              />

              <div className="lg:col-span-8 xl:col-span-9 max-w-3xl">
                {staffMemberId && isStaffError && !member ? (
                  <DetailDrawerErrorState
                    error={staffError}
                    entityLabel="team member"
                    onRetry={() => refetchMember()}
                    onClose={requestClose}
                  />
                ) : staffMemberId && isLoadingDetails && !member ? (
                  <div className="space-y-6 animate-pulse">
                    <div className="h-10 w-48 bg-surface-faded rounded-btn" />
                    <div className="h-64 bg-surface-faded rounded-card" />
                  </div>
                ) : (
                  <form
                    ref={formRef}
                    id="team-member-form"
                    onSubmit={handleSubmit(onSubmit, () => setActiveTab('profile'))}
                    className="space-y-6"
                  >
                    {Boolean(staffMemberId) && isStaffError && member && (
                      <DetailRefreshBanner
                        error={staffError}
                        entityLabel="team member"
                        onRetry={() => refetchMember()}
                      />
                    )}
                    {syncError && (
                      <div
                        role="alert"
                        className="rounded-input border border-danger/40 bg-danger-subtle p-3.5 text-xs font-medium text-danger"
                      >
                        {syncError}
                      </div>
                    )}
                    <StaffEditorFormPanels
                      activeTab={activeTab}
                      isReadOnly={isReadOnly}
                      isEditing={isEditing}
                      staffMemberId={effectiveStaffId}
                      member={member}
                      register={register}
                      watch={watch}
                      setValue={setValue}
                      errors={errors}
                      selectedServiceIds={selectedServiceIds}
                      onChangeSelectedServices={setSelectedServiceIds}
                      selectedBranchIds={selectedBranchIds}
                      onChangeSelectedBranches={setSelectedBranchIds}
                      primaryBranchId={primaryBranchId}
                      onChangePrimaryBranch={setPrimaryBranchId}
                      selectedRoleId={selectedRoleId ?? currentRoleId}
                      onSelectRole={setSelectedRoleId}
                    />
                  </form>
                )}
              </div>
            </div>
          </div>

          <StaffEditorMobileBar
            isEditing={isEditing}
            isSubmitting={isSubmittingForm}
            isSubmitDisabled={isRouteEditBlocked}
            onSubmit={() => formRef.current?.requestSubmit()}
            readOnly={isReadOnly}
          />
        </SheetContent>
      </Sheet>

      <EditorUnsavedChangesDialog
        open={isDiscardDialogOpen}
        onKeepEditing={() => setIsDiscardDialogOpen(false)}
        onDiscardChanges={performClose}
      />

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
