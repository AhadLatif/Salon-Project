'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { EditorSheetLayout } from '@/components/layout/editor-sheet-layout';
import { useActiveBusiness } from '@/features/business/context';
import { assignServiceToStaff } from '@/features/staff/api';
import { assignServiceToBranch, ServiceApiError } from '../api';
import {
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

export function NewServiceView({ serviceId }: NewServiceViewProps) {
  const router = useRouter();
  const isEditing = Boolean(serviceId);

  const { activeBusiness } = useActiveBusiness();
  const businessId = activeBusiness?.id ?? null;

  const [activeTab, setActiveTab] = useState<ActiveTab>('basic');
  const [formError, setFormError] = useState<string | null>(null);
  const [showExtraTime, setShowExtraTime] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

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

  const onSubmit = async (values: ServiceFormValues) => {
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

        // Assign selected branches if any
        if (businessId && selectedBranchIds.size > 0) {
          await Promise.all(
            Array.from(selectedBranchIds).map((branchId) =>
              assignServiceToBranch(businessId, created.id, { branchId }),
            ),
          );
        }

        // Assign selected staff members if any
        if (businessId && selectedStaffIds.size > 0) {
          await Promise.all(
            Array.from(selectedStaffIds).map((staffMemberId) =>
              assignServiceToStaff(businessId, staffMemberId, {
                serviceId: created.id,
                isBookable: true,
              }),
            ),
          );
        }

        toast.success(`Service "${values.name.trim()}" created`);
        router.push('/partner/services');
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
    }
  };

  // F-14 / FE-18: Reveal containing tab + extra-time disclosure and focus invalid control
  const onInvalid = (formErrors: typeof errors) => {
    revealFields(Object.keys(formErrors) as (keyof ServiceFormValues)[]);
  };

  const pageTitle = isEditing ? existingService?.name || 'Edit service' : 'New service';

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
        isSubmitting={isSubmitting}
        isDirty={isDirty || areAssignmentsDirty}
        isSubmitDisabled={isEditing && (isLoadingService || isServiceError || !existingService)}
        submitLabel={isEditing ? 'Save changes' : 'Save'}
        submittingLabel="Saving…"
        onSubmit={handleSubmit(onSubmit, onInvalid)}
        backHref="/partner/services"
        tabs={SERVICE_TABS}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        error={formError}
        requiredPermission={isEditing ? 'service.update' : 'service.create'}
      >
        {isEditing && isServiceError ? (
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
