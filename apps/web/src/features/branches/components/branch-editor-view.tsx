'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@salon/ui';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { FieldErrors } from 'react-hook-form';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { EditorSheetLayout } from '@/components/layout/editor-sheet-layout';
import { PAKISTAN_BRANCH_DEFAULTS } from '@/features/branches/location-defaults';
import { useCapability } from '@/features/rbac';
import { branchAccess } from '../access';
import { BranchApiError } from '../api';
import {
  useBranchDetails,
  useCreateBranch,
  useDeleteBranch,
  useUpdateBranch,
  useUpdateBranchHours,
} from '../hooks';
import type { BranchOpeningHour } from '../types';
import { BranchDeleteDialog } from './branch-delete-dialog';
import { BranchEditorAddressPanel } from './branch-editor-address-panel';
import { BranchEditorGeneralPanel } from './branch-editor-general-panel';
import { BranchEditorHours } from './branch-editor-hours';
import {
  BRANCH_EDITOR_TABS,
  type BranchEditorTab,
  type BranchFormValues,
  branchFormSchema,
  confirmedPinPayload,
  DEFAULT_HOURS,
  FIELD_TO_TAB,
  SERVER_TO_FORM_MAP,
} from './branch-editor-schema';
import { BranchStatusCard } from './branch-status-card';

export type { BranchEditorTab };

interface BranchEditorViewProps {
  branchId?: string;
}

export function BranchEditorView({ branchId }: BranchEditorViewProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [activeTab, setActiveTab] = useState<BranchEditorTab>('general');
  const [formError, setFormError] = useState<string | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [openingHours, setOpeningHours] = useState<BranchOpeningHour[]>(DEFAULT_HOURS);
  const [baselineHoursJson, setBaselineHoursJson] = useState(() => JSON.stringify(DEFAULT_HOURS));
  const hydratedBranchIdRef = useRef<string | null>(null);

  const isEditing = Boolean(branchId);
  const editorPolicy = isEditing ? branchAccess.editBasics : branchAccess.create;
  const { allowed: canEdit } = useCapability(editorPolicy);

  const {
    data: branch,
    isLoading: isLoadingDetails,
    isError: isBranchError,
    refetch: refetchBranch,
  } = useBranchDetails(branchId ?? null);
  const createMutation = useCreateBranch();
  const updateMutation = useUpdateBranch();
  const updateHoursMutation = useUpdateBranchHours();
  const deleteMutation = useDeleteBranch();

  const isSubmitting =
    createMutation.isPending || updateMutation.isPending || updateHoursMutation.isPending;

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors, isDirty },
  } = useForm<BranchFormValues>({
    resolver: zodResolver(branchFormSchema),
    mode: 'onBlur',
    defaultValues: {
      name: '',
      phoneNumber: '',
      email: '',
      addressLine1: '',
      addressLine2: '',
      city: '',
      state: '',
      postalCode: '',
      ...PAKISTAN_BRANCH_DEFAULTS,
      status: 'active',
      confirmedPin: null,
    },
  });

  const watchedName = watch('name');
  const isHoursDirty = JSON.stringify(openingHours) !== baselineHoursJson;
  const isHoursDirtyRef = useRef(isHoursDirty);
  isHoursDirtyRef.current = isHoursDirty;

  useEffect(() => {
    if (!isEditing) {
      hydratedBranchIdRef.current = null;
      return;
    }
    if (!branch) return;

    const mappedValues: BranchFormValues = {
      name: branch.name,
      phoneNumber: branch.phoneNumber ?? '',
      email: branch.email ?? '',
      addressLine1: branch.addressLine1,
      addressLine2: branch.addressLine2 ?? '',
      city: branch.city,
      state: branch.state ?? '',
      postalCode: branch.postalCode ?? '',
      countryCode: branch.countryCode,
      timezone: branch.timezone,
      currency: branch.currency,
      status: branch.status,
      confirmedPin: null,
    };

    const normalizedHours: BranchOpeningHour[] =
      branch.openingHours && branch.openingHours.length > 0
        ? [1, 2, 3, 4, 5, 6, 7].map((day) => {
            const existing = branch.openingHours?.find((h) => h.dayOfWeek === day);
            return (
              existing ?? {
                dayOfWeek: day,
                isClosed: true,
                opensAt: null,
                closesAt: null,
                shiftName: null,
              }
            );
          })
        : DEFAULT_HOURS;

    if (hydratedBranchIdRef.current !== branch.id) {
      hydratedBranchIdRef.current = branch.id;
      reset(mappedValues);
      setOpeningHours(normalizedHours);
      setBaselineHoursJson(JSON.stringify(normalizedHours));
    } else {
      reset(mappedValues, { keepDirtyValues: true, keepErrors: true });
      if (!isHoursDirtyRef.current) {
        setOpeningHours(normalizedHours);
        setBaselineHoursJson(JSON.stringify(normalizedHours));
      }
    }
  }, [branch, isEditing, reset]);

  async function onSubmit(data: BranchFormValues) {
    setFormError(null);
    let cleanPhone: string | null = null;
    if (data.phoneNumber?.trim()) {
      const stripped = data.phoneNumber.replace(/[\s()-]/g, '');
      cleanPhone = stripped.startsWith('+') ? stripped : `+${stripped}`;
    }

    try {
      if (isEditing && branchId) {
        await updateMutation.mutateAsync({
          branchId,
          payload: {
            name: data.name,
            phoneNumber: cleanPhone,
            email: data.email || null,
            addressLine1: data.addressLine1,
            addressLine2: data.addressLine2 || null,
            city: data.city,
            state: data.state || null,
            postalCode: data.postalCode || null,
            countryCode: data.countryCode.toUpperCase(),
            timezone: data.timezone,
            currency: data.currency.toUpperCase(),
            status: data.status,
            ...confirmedPinPayload(data),
          },
        });

        if (isHoursDirty) {
          await updateHoursMutation.mutateAsync({ branchId, openingHours });
        }

        toast.success(`Location "${data.name}" updated successfully`);
        router.push('/partner/branch');
      } else {
        await createMutation.mutateAsync({
          name: data.name,
          phoneNumber: cleanPhone,
          email: data.email || null,
          addressLine1: data.addressLine1,
          addressLine2: data.addressLine2 || null,
          city: data.city,
          state: data.state || null,
          postalCode: data.postalCode || null,
          countryCode: data.countryCode.toUpperCase(),
          timezone: data.timezone,
          currency: data.currency.toUpperCase(),
          openingHours,
          ...confirmedPinPayload(data),
        });

        toast.success(`Location "${data.name}" added successfully`);
        router.push('/partner/branch');
      }
    } catch (err: unknown) {
      if (err instanceof BranchApiError && err.details) {
        let firstFailedTab: BranchEditorTab | null = null;
        for (const [backendField, message] of Object.entries(err.details)) {
          const formField = SERVER_TO_FORM_MAP.get(backendField);
          if (formField) {
            setError(formField, { type: 'server', message });
            if (!firstFailedTab && FIELD_TO_TAB[backendField]) {
              firstFailedTab = FIELD_TO_TAB[backendField];
            }
          }
        }
        if (firstFailedTab) {
          setActiveTab(firstFailedTab);
        }
      }
      const message = err instanceof Error ? err.message : 'Failed to save location';
      setFormError(message);
      toast.error(message);
    }
  }

  async function handleDeleteBranch() {
    if (!branchId) return;
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(branchId);
      toast.success('Location deleted successfully');
      router.push('/partner/branch');
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message ? err.message : 'Failed to delete location';
      setDeleteError(message);
      toast.error(message);
    }
  }

  function onInvalid(formErrors: FieldErrors<BranchFormValues>) {
    const firstBadField = Object.keys(formErrors)[0];
    if (firstBadField && FIELD_TO_TAB[firstBadField]) {
      setActiveTab(FIELD_TO_TAB[firstBadField]);
    }
  }

  function handleTriggerSubmit() {
    formRef.current?.requestSubmit();
  }

  const pageTitle = isEditing ? branch?.name || 'Edit location' : 'Add location';

  return (
    <>
      <EditorSheetLayout
        title={pageTitle}
        badge={
          isEditing && branch
            ? {
                label: branch.status,
                variant: branch.status === 'active' ? 'outline' : 'secondary',
              }
            : undefined
        }
        isSubmitting={isSubmitting}
        isDirty={isDirty || isHoursDirty}
        isSubmitDisabled={isEditing && (isLoadingDetails || isBranchError || !branch)}
        submitLabel={isEditing ? 'Save changes' : 'Add location'}
        submittingLabel={isEditing ? 'Saving…' : 'Adding…'}
        onSubmit={handleTriggerSubmit}
        backHref="/partner/branch"
        tabs={BRANCH_EDITOR_TABS}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        error={formError}
        requiredPermission={editorPolicy}
        sidebarExtra={
          isEditing && branch ? (
            <BranchStatusCard
              branch={branch}
              onDelete={() => setIsDeleteDialogOpen(true)}
              isDeleting={deleteMutation.isPending}
            />
          ) : undefined
        }
      >
        {isEditing && isBranchError ? (
          <div className="rounded-card border border-danger/30 bg-surface p-8 shadow-sm text-center space-y-4 max-w-lg mx-auto my-8">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-danger-subtle text-danger">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-primary">Location not found</h2>
              <p className="text-xs text-muted-foreground mt-1">
                Unable to load location details. Please check your connection and try again.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetchBranch()}
              className="rounded-btn text-xs font-semibold px-4 h-9 gap-1.5 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Try again</span>
            </Button>
          </div>
        ) : isEditing && isLoadingDetails ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-10 w-48 bg-surface-faded rounded-btn" />
            <div className="h-64 bg-surface-faded rounded-card" />
          </div>
        ) : (
          <form
            ref={formRef}
            id="branch-editor-form"
            onSubmit={handleSubmit(onSubmit, onInvalid)}
            noValidate
            className="space-y-8"
          >
            {/* General Information Panel */}
            <div hidden={activeTab !== 'general'}>
              <BranchEditorGeneralPanel
                register={register}
                control={control}
                errors={errors}
                watchedName={watchedName}
              />
            </div>

            {/* Address & Regional Settings Panel */}
            <div hidden={activeTab !== 'address'}>
              <BranchEditorAddressPanel
                key={branchId ?? 'new'}
                branch={branch}
                setValue={setValue}
                enabled={activeTab === 'address' && canEdit && !isSubmitting}
                register={register}
                control={control}
                errors={errors}
              />
            </div>

            {/* Weekly Opening Hours Panel */}
            <div hidden={activeTab !== 'hours'}>
              <div className="space-y-8 animate-step-enter">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-primary">
                    Weekly Opening Hours
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
                    Set daily opening and closing hours for clients to book services at this
                    location.
                  </p>
                </div>
                <BranchEditorHours
                  openingHours={openingHours}
                  onChange={(updated) => setOpeningHours(updated)}
                />
              </div>
            </div>
          </form>
        )}
      </EditorSheetLayout>

      <BranchDeleteDialog
        branchName={branch?.name}
        open={isDeleteDialogOpen}
        onOpenChange={(open) => {
          setIsDeleteDialogOpen(open);
          if (!open) setDeleteError(null);
        }}
        onConfirmDelete={handleDeleteBranch}
        isDeleting={deleteMutation.isPending}
        errorMessage={deleteError}
      />
    </>
  );
}
