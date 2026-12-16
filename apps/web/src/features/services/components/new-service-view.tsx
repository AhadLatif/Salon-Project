'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { EditorSheetLayout } from '@/components/layout/editor-sheet-layout';
import { useActiveBusiness } from '@/features/business/context';
import { fetchStaffMemberDetails, StaffApiError } from '@/features/staff/api';
import { useAssignServiceToStaff } from '@/features/staff/hooks';
import { ServiceApiError } from '../api';
import {
  useAssignServiceToBranch,
  useCreateService,
  useServiceCategories,
  useServiceDetails,
  useUpdateService,
} from '../hooks';
import {
  type ActiveTab,
  resolveServiceFieldReveal,
  SERVER_TO_FORM,
  type ServiceFormValues,
  serviceFormSchema,
} from '../schema';
import { AddCategoryModal } from './add-category-modal';
import { BasicDetailsTab } from './service-form/basic-details-tab';
import { OnlineBookingTab } from './service-form/online-booking-tab';
import { ServiceLocationsTab } from './service-form/service-locations-tab';
import { SERVICE_TABS } from './service-form/service-tabs.config';
import { ServiceTeamTab } from './service-form/service-team-tab';
import { ServiceNotFoundState } from './service-not-found-state';
import { useServiceAssignmentDraft } from './use-service-assignment-draft';

interface NewServiceViewProps {
  serviceId?: string;
}

interface PendingServiceAssignments {
  businessId: string;
  serviceId: string;
  name: string;
  branchIds: string[];
  staffIds: string[];
}

export function NewServiceView({ serviceId }: NewServiceViewProps) {
  const router = useRouter();
  const isEditing = Boolean(serviceId);

  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id ?? null;

  const [activeTab, setActiveTab] = useState<ActiveTab>('basic');
  const [formError, setFormError] = useState<string | null>(null);
  const [showExtraTime, setShowExtraTime] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [pendingAssignments, setPendingAssignments] = useState<PendingServiceAssignments | null>(
    null,
  );
  const [isRetryingAssignments, setIsRetryingAssignments] = useState(false);
  const savingRef = useRef(false);

  const {
    selectedBranchIds,
    selectedStaffIds,
    handleToggleBranch,
    handleToggleStaff,
    handleSelectAllStaff,
    handleClearStaff,
    areAssignmentsDirty,
  } = useServiceAssignmentDraft(isEditing);

  const { data: categories = [] } = useServiceCategories();

  const {
    data: existingService,
    isLoading: isLoadingService,
    isError: isServiceError,
    refetch: refetchService,
  } = useServiceDetails(serviceId || null);

  const createServiceMutation = useCreateService();
  const updateServiceMutation = useUpdateService();
  const assignBranch = useAssignServiceToBranch();
  const assignStaff = useAssignServiceToStaff();

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    setFocus,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema),
    mode: 'onBlur',
    defaultValues: {
      name: '',
      categoryId: '',
      description: '',
      priceType: 'fixed',
      price: '40.00',
      durationMinutes: 60,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 0,
      color: 'service-1',
      isBookable: true,
    },
  });

  const watchedName = watch('name') || '';
  const watchedDescription = watch('description') || '';
  const watchedPriceType = watch('priceType');
  const watchedCategoryId = watch('categoryId');
  const watchedColor = watch('color') || 'service-1';
  const watchedDuration = watch('durationMinutes') || 60;

  const hydratedServiceIdRef = useRef<string | null>(null);
  const [pendingFocusPlan, setPendingFocusPlan] = useState<{
    field: keyof ServiceFormValues;
    elementId: string | null;
  } | null>(null);

  const revealFields = (fields: (keyof ServiceFormValues)[]) => {
    const plan = resolveServiceFieldReveal(fields);
    if (!plan.firstField) return;
    if (plan.targetTab) {
      setActiveTab(plan.targetTab);
    }
    if (plan.expandExtraTime) {
      setShowExtraTime(true);
    }
    setPendingFocusPlan({
      field: plan.firstField,
      elementId: plan.focusElementId,
    });
  };

  useEffect(() => {
    if (!pendingFocusPlan) return;
    const { field, elementId } = pendingFocusPlan;
    setPendingFocusPlan(null);
    const el = elementId ? document.getElementById(elementId) : null;
    if (el instanceof HTMLElement) {
      el.focus();
    } else {
      setFocus(field);
    }
  }, [pendingFocusPlan, setFocus]);

  // Set default category when categories load if empty
  useEffect(() => {
    if (categories.length > 0 && !watchedCategoryId && !isEditing) {
      setValue('categoryId', categories[0].id);
    }
  }, [categories, watchedCategoryId, isEditing, setValue]);

  // Hydrate once per service; preserve dirty fields on background refresh (FE-10)
  useEffect(() => {
    if (!isEditing) {
      hydratedServiceIdRef.current = null;
      return;
    }
    if (!existingService) return;

    const mappedValues: ServiceFormValues = {
      name: existingService.name,
      categoryId: existingService.categoryId,
      description: existingService.description || '',
      priceType: existingService.defaultPrice === '0.00' ? 'free' : 'fixed',
      price: existingService.defaultPrice,
      durationMinutes: existingService.defaultDurationMinutes,
      bufferBeforeMinutes: existingService.bufferBeforeMinutes,
      bufferAfterMinutes: existingService.bufferAfterMinutes,
      color: existingService.color || 'service-1',
      isBookable: existingService.isBookable,
    };

    if (hydratedServiceIdRef.current !== existingService.id) {
      hydratedServiceIdRef.current = existingService.id;
      reset(mappedValues);
      setShowExtraTime(
        existingService.bufferBeforeMinutes > 0 || existingService.bufferAfterMinutes > 0,
      );
    } else {
      reset(mappedValues, { keepDirtyValues: true, keepErrors: true });
    }
  }, [existingService, isEditing, reset]);

  const finishAssignments = async (pending: PendingServiceAssignments) => {
    const { branchIds, staffIds, serviceId: createdServiceId } = pending;
    const [branchResults, staffResults] = await Promise.all([
      Promise.allSettled(
        branchIds.map((branchId) =>
          assignBranch.mutateAsync({ serviceId: createdServiceId, payload: { branchId } }),
        ),
      ),
      Promise.allSettled(
        staffIds.map(async (staffMemberId) => {
          try {
            await assignStaff.mutateAsync({
              staffMemberId,
              payload: { serviceId: createdServiceId, isBookable: true },
            });
          } catch (error) {
            if (!(error instanceof StaffApiError) || error.status !== 409) throw error;
            // A prior write can succeed even when the response is lost.
            const staff = await fetchStaffMemberDetails(pending.businessId, staffMemberId);
            if (
              !staff.serviceAssignments?.some(
                (assignment) => assignment.serviceId === createdServiceId && assignment.isBookable,
              )
            )
              throw error;
          }
        }),
      ),
    ]);
    const failedBranchIds = branchIds.filter(
      (_, index) => branchResults[index]?.status === 'rejected',
    );
    const failedStaffIds = staffIds.filter(
      (_, index) => staffResults[index]?.status === 'rejected',
    );

    if (failedBranchIds.length || failedStaffIds.length) {
      setPendingAssignments({ ...pending, branchIds: failedBranchIds, staffIds: failedStaffIds });
      const failed = [...branchResults, ...staffResults].find(
        (result) => result.status === 'rejected',
      );
      const detail = failed?.reason instanceof Error ? ` ${failed.reason.message}` : '';
      const failedCount = failedBranchIds.length + failedStaffIds.length;
      setFormError(
        `Service saved. ${failedCount} of ${branchIds.length + staffIds.length} assignments failed.${detail}`,
      );
      return;
    }

    setPendingAssignments(null);
    toast.success(`Service "${pending.name}" created`);
    router.push('/partner/services');
  };

  const retryAssignments = async () => {
    if (!pendingAssignments || savingRef.current) return;
    if (pendingAssignments.businessId !== businessId) {
      setFormError('Switch back to the service’s workspace to retry the assignments.');
      return;
    }
    savingRef.current = true;
    setIsRetryingAssignments(true);
    setFormError(null);
    try {
      await finishAssignments(pendingAssignments);
    } finally {
      savingRef.current = false;
      setIsRetryingAssignments(false);
    }
  };

  const onSubmit = async (values: ServiceFormValues) => {
    if (savingRef.current || pendingAssignments || !businessId) return;
    savingRef.current = true;
    setFormError(null);
    const finalPrice = values.priceType === 'free' ? '0.00' : values.price;

    try {
      if (isEditing && serviceId) {
        await updateServiceMutation.mutateAsync({
          serviceId,
          payload: {
            name: values.name.trim(),
            categoryId: values.categoryId,
            description: values.description?.trim() || null,
            defaultPrice: finalPrice,
            defaultDurationMinutes: values.durationMinutes,
            bufferBeforeMinutes: values.bufferBeforeMinutes,
            bufferAfterMinutes: values.bufferAfterMinutes,
            color: values.color || null,
            isBookable: values.isBookable,
          },
        });
        toast.success(`Service "${values.name.trim()}" updated`);
        router.push('/partner/services');
      } else {
        const created = await createServiceMutation.mutateAsync({
          name: values.name.trim(),
          categoryId: values.categoryId,
          description: values.description?.trim() || null,
          defaultPrice: finalPrice,
          defaultDurationMinutes: values.durationMinutes,
          bufferBeforeMinutes: values.bufferBeforeMinutes,
          bufferAfterMinutes: values.bufferAfterMinutes,
          color: values.color || null,
          isBookable: values.isBookable,
        });

        await finishAssignments({
          businessId,
          serviceId: created.id,
          name: values.name.trim(),
          branchIds: Array.from(selectedBranchIds),
          staffIds: Array.from(selectedStaffIds),
        });
      }
    } catch (err) {
      // F-14 / FE-18: Map backend field errors and reveal hidden tab/section + focus
      if (err instanceof ServiceApiError && err.details && Object.keys(err.details).length > 0) {
        const mappedFields: (keyof ServiceFormValues)[] = [];
        const unmappedMessages: string[] = [];

        for (const [backendField, message] of Object.entries(err.details)) {
          const formField = SERVER_TO_FORM[backendField];
          if (formField) {
            setError(formField, { type: 'server', message });
            mappedFields.push(formField);
          } else {
            unmappedMessages.push(`${backendField}: ${message}`);
          }
        }
        revealFields(mappedFields);
        if (unmappedMessages.length > 0) {
          setFormError(`Please resolve the field errors: ${unmappedMessages.join(', ')}`);
        } else if (mappedFields.length > 0) {
          setFormError('Please resolve the highlighted field errors.');
        } else {
          setFormError(err.message || 'Please resolve the highlighted field errors.');
        }
      } else if (err instanceof Error) {
        setFormError(err.message);
      } else {
        setFormError('Failed to save service. Please check details.');
      }
    } finally {
      savingRef.current = false;
    }
  };

  // F-14 / FE-18: Reveal containing tab + extra-time disclosure and focus invalid control
  const onInvalid = (formErrors: typeof errors) => {
    revealFields(Object.keys(formErrors) as (keyof ServiceFormValues)[]);
  };

  const pageTitle =
    pendingAssignments?.name ??
    (isEditing ? existingService?.name || 'Edit service' : 'New service');

  const badgeConfig =
    isEditing && existingService
      ? {
          label: existingService.isBookable ? 'Active' : 'Draft',
          variant: (existingService.isBookable ? 'success' : 'outline') as 'success' | 'outline',
        }
      : { label: 'New', variant: 'outline' as const };

  return (
    <>
      <EditorSheetLayout<ActiveTab>
        title={pageTitle}
        badge={badgeConfig}
        isSubmitting={isSubmitting || isRetryingAssignments}
        isDirty={isDirty || areAssignmentsDirty || Boolean(pendingAssignments)}
        isSubmitDisabled={isEditing && (isLoadingService || isServiceError || !existingService)}
        submitLabel={pendingAssignments ? 'Retry assignments' : isEditing ? 'Save changes' : 'Save'}
        submittingLabel="Saving…"
        onSubmit={pendingAssignments ? retryAssignments : handleSubmit(onSubmit, onInvalid)}
        backHref="/partner/services"
        tabs={pendingAssignments ? [] : SERVICE_TABS}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        error={formError}
        requiredPermission={isEditing ? 'service.update' : 'service.create'}
      >
        {pendingAssignments ? (
          <p className="text-sm text-muted-foreground">
            Retry the remaining assignments, or close and manage them from the saved service.
          </p>
        ) : isEditing && isServiceError ? (
          <ServiceNotFoundState onRetry={() => refetchService()} />
        ) : isEditing && isLoadingService ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-10 w-48 bg-surface-faded rounded-btn" />
            <div className="h-64 bg-surface-faded rounded-card" />
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="space-y-8">
            {/* Panels use hidden instead of unmounting so RHF fields remain registered (F-14) */}
            <div hidden={activeTab !== 'basic'}>
              <BasicDetailsTab
                register={register}
                control={control}
                errors={errors}
                setValue={setValue}
                watchedName={watchedName}
                watchedDescription={watchedDescription}
                watchedPriceType={watchedPriceType}
                watchedColor={watchedColor}
                watchedDuration={watchedDuration}
                categories={categories}
                onOpenAddCategory={() => setIsCategoryModalOpen(true)}
                showExtraTime={showExtraTime}
                onToggleExtraTime={() => setShowExtraTime((prev) => !prev)}
              />
            </div>

            <div hidden={activeTab !== 'locations'}>
              <ServiceLocationsTab
                serviceId={serviceId}
                selectedBranchIds={selectedBranchIds}
                onToggleBranch={handleToggleBranch}
                isEditing={isEditing}
              />
            </div>

            <div hidden={activeTab !== 'team'}>
              <ServiceTeamTab
                serviceId={serviceId}
                selectedStaffIds={selectedStaffIds}
                onToggleStaff={handleToggleStaff}
                onSelectAllStaff={handleSelectAllStaff}
                onClearStaff={handleClearStaff}
                isEditing={isEditing}
              />
            </div>

            <div hidden={activeTab !== 'online'}>
              <OnlineBookingTab watch={watch} setValue={setValue} />
            </div>
          </form>
        )}
      </EditorSheetLayout>

      {/* Add Category Modal */}
      <AddCategoryModal
        open={isCategoryModalOpen}
        onOpenChange={setIsCategoryModalOpen}
        onCreated={(newCatId) =>
          setValue('categoryId', newCatId, { shouldDirty: true, shouldValidate: true })
        }
      />
    </>
  );
}
