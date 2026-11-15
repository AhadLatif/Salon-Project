'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Sliders, User } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ConfirmActionDialog } from '@/components/layout/confirm-action-dialog';
import {
  DetailDrawerErrorState,
  DetailRefreshBanner,
} from '@/components/layout/detail-drawer-error-state';
import { EditorSheetLayout, type EditorTabGroup } from '@/components/layout/editor-sheet-layout';
import { useCapability } from '@/features/rbac';
import { applyServerValidationErrors } from '@/lib/form-draft';
import { customerAccess } from '../access';
import { CustomerApiError } from '../api';
import {
  useAddCustomerNote,
  useArchiveCustomer,
  useCreateCustomer,
  useCustomerDetails,
  useCustomerNotes,
  useDeleteCustomerNote,
  useUpdateCustomer,
} from '../hooks';
import {
  buildCreateCustomerPayload,
  buildUpdateCustomerPayload,
  type ClientFormValues,
  COUNTRY_CODES,
  clientCustomerSchema,
  DEFAULT_CUSTOMER_VALUES,
  FIELD_TO_TAB,
  normalizePhoneNumber,
  SERVER_TO_FORM,
  type SubPanelTab,
} from '../schema';
import { CustomerProfileTab } from './customer-form/customer-profile-tab';
import { CustomerSettingsTab } from './customer-form/customer-settings-tab';
import { CustomerStatusCard } from './customer-form/customer-status-card';

export type { ClientFormValues, SubPanelTab };
export { COUNTRY_CODES, normalizePhoneNumber };

const CUSTOMER_TABS: EditorTabGroup<SubPanelTab>[] = [
  {
    title: 'Personal',
    items: [{ id: 'profile', label: 'Profile', icon: User }],
  },
  {
    title: 'Settings',
    items: [{ id: 'settings', label: 'Settings & Notes', icon: Sliders }],
  },
];

interface CustomerEditorViewProps {
  customerId?: string;
}

export function CustomerEditorView({ customerId }: CustomerEditorViewProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<SubPanelTab>('profile');
  const [formError, setFormError] = useState<string | null>(null);
  const [newNote, setNewNote] = useState('');
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  const isEditing = Boolean(customerId);

  const {
    data: activeCustomer,
    isLoading: isLoadingCustomer,
    isError: isCustomerError,
    error: customerError,
    refetch: refetchCustomer,
  } = useCustomerDetails(customerId ?? null);

  const {
    data: notesData,
    isLoading: isLoadingNotes,
    isError: isNotesError,
    refetch: refetchNotes,
  } = useCustomerNotes(customerId ?? null);

  const createCustomerMutation = useCreateCustomer();
  const updateCustomerMutation = useUpdateCustomer();
  const archiveCustomerMutation = useArchiveCustomer();
  const addNoteMutation = useAddCustomerNote();
  const deleteNoteMutation = useDeleteCustomerNote();

  const { allowed: canUpdate } = useCapability(customerAccess.update);
  const { allowed: canDelete } = useCapability(customerAccess.delete);
  const { allowed: canAddNote } = useCapability(customerAccess.addNote);
  const { allowed: canDeleteNote } = useCapability(customerAccess.deleteNote);

  const canToggleArchive = activeCustomer?.status === 'active' ? canDelete : canUpdate;

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ClientFormValues>({
    resolver: zodResolver(clientCustomerSchema),
    mode: 'onBlur',
    defaultValues: DEFAULT_CUSTOMER_VALUES,
  });

  const hydratedCustomerIdRef = useRef<string | null>(null);

  // Hydrate once per entity; preserve dirty fields on background refresh (FE-10)
  useEffect(() => {
    if (!isEditing) {
      hydratedCustomerIdRef.current = null;
      return;
    }
    if (!activeCustomer) return;

    let pNum = activeCustomer.phoneNumber || '';
    let cCode = '+1';
    for (const item of COUNTRY_CODES) {
      if (pNum.startsWith(item.code)) {
        cCode = item.code;
        pNum = pNum.slice(item.code.length).trim();
        break;
      }
    }

    const mappedValues: ClientFormValues = {
      firstName: activeCustomer.firstName || '',
      lastName: activeCustomer.lastName || '',
      email: activeCustomer.email || '',
      countryCode: cCode,
      phoneNumber: pNum,
      dateOfBirth: activeCustomer.dateOfBirth || '',
      gender: activeCustomer.gender || '',
      pronouns: '',
      addressLine1: '',
      addressLine2: '',
      city: '',
      stateProvince: '',
      postalCode: '',
      country: '',
      emergencyName: '',
      emergencyRelation: '',
      emergencyPhone: '',
      emergencyEmail: '',
      marketingOptIn: activeCustomer.marketingOptIn ?? true,
      appointmentReminders: true,
    };

    if (hydratedCustomerIdRef.current !== activeCustomer.id) {
      hydratedCustomerIdRef.current = activeCustomer.id;
      reset(mappedValues);
    } else {
      reset(mappedValues, { keepDirtyValues: true, keepErrors: true });
    }
  }, [activeCustomer, isEditing, reset]);

  const watchedFirstName = watch('firstName');
  const watchedLastName = watch('lastName');

  async function onSubmit(data: ClientFormValues) {
    setFormError(null);

    try {
      if (isEditing && customerId) {
        await updateCustomerMutation.mutateAsync({
          customerId,
          payload: buildUpdateCustomerPayload(data, activeCustomer),
        });
        toast.success('Client updated successfully');
        router.push('/partner/customers');
      } else {
        await createCustomerMutation.mutateAsync(buildCreateCustomerPayload(data));
        toast.success(`Client "${data.firstName.trim()}" created successfully`);
        router.push('/partner/customers');
      }
    } catch (err) {
      if (err instanceof CustomerApiError && err.details && Object.keys(err.details).length > 0) {
        const { mappedFields, summaryMessage } = applyServerValidationErrors({
          details: err.details,
          serverToForm: SERVER_TO_FORM,
          setError,
        });
        const firstField = mappedFields[0] as keyof ClientFormValues | undefined;
        if (firstField && FIELD_TO_TAB[firstField]) {
          setActiveTab(FIELD_TO_TAB[firstField]);
        }
        setFormError(summaryMessage ?? err.message);
      } else if (err instanceof Error) {
        setFormError(err.message);
      } else {
        setFormError('Failed to save client. Please check the fields.');
      }
    }
  }

  const onInvalid = (formErrors: typeof errors) => {
    const firstBadField = Object.keys(formErrors)[0] as keyof ClientFormValues | undefined;
    if (firstBadField && FIELD_TO_TAB[firstBadField]) {
      setActiveTab(FIELD_TO_TAB[firstBadField]);
    }
  };

  async function handleAddNote() {
    if (!newNote.trim() || !customerId) return;
    try {
      await addNoteMutation.mutateAsync({
        customerId,
        note: newNote.trim(),
      });
      setNewNote('');
      toast.success('Stylist note added');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add note');
    }
  }

  async function handleDeleteNote(noteId: string) {
    if (!customerId) return;
    try {
      await deleteNoteMutation.mutateAsync({
        customerId,
        noteId,
      });
      toast.success('Note removed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete note');
    }
  }

  async function handleToggleArchiveRequest() {
    if (!activeCustomer || !customerId) return;
    if (activeCustomer.status === 'archived') {
      try {
        await updateCustomerMutation.mutateAsync({
          customerId,
          payload: { status: 'active' },
        });
        toast.success('Client restored to active status');
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to update client status');
      }
      return;
    }
    setArchiveError(null);
    setIsArchiveDialogOpen(true);
  }

  async function handleConfirmArchive() {
    if (!customerId) return;
    setArchiveError(null);
    try {
      await archiveCustomerMutation.mutateAsync(customerId);
      setIsArchiveDialogOpen(false);
      toast.success('Client archived');
    } catch (err) {
      setArchiveError(err instanceof Error ? err.message : 'Failed to archive client');
    }
  }

  const fullName = `${activeCustomer?.firstName || ''} ${activeCustomer?.lastName || ''}`.trim();
  const pageTitle = isEditing ? fullName || 'Client details' : 'Add a new client';

  const badgeConfig =
    isEditing && activeCustomer
      ? {
          label: activeCustomer.status === 'active' ? 'Active' : 'Archived',
          variant: (activeCustomer.status === 'active' ? 'success' : 'outline') as
            | 'success'
            | 'outline',
        }
      : { label: 'New', variant: 'outline' as const };

  return (
    <>
      <EditorSheetLayout<SubPanelTab>
        title={pageTitle}
        badge={badgeConfig}
        isSubmitting={isSubmitting}
        isDirty={isDirty || newNote.trim().length > 0}
        isSubmitDisabled={isEditing && (isLoadingCustomer || !activeCustomer)}
        submitLabel={isEditing ? 'Save changes' : 'Save client'}
        submittingLabel="Saving…"
        onSubmit={handleSubmit(onSubmit, onInvalid)}
        backHref="/partner/customers"
        tabs={CUSTOMER_TABS}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        error={formError}
        requiredPermission={isEditing ? customerAccess.update : customerAccess.create}
        sidebarExtra={
          isEditing && activeCustomer && canToggleArchive ? (
            <CustomerStatusCard
              customer={activeCustomer}
              onToggleArchive={handleToggleArchiveRequest}
              isPending={archiveCustomerMutation.isPending || updateCustomerMutation.isPending}
            />
          ) : null
        }
      >
        {isEditing && isCustomerError && !activeCustomer ? (
          <DetailDrawerErrorState
            error={customerError}
            entityLabel="client"
            onRetry={() => refetchCustomer()}
            onClose={() => router.push('/partner/customers')}
          />
        ) : isEditing && isLoadingCustomer && !activeCustomer ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-10 w-48 bg-surface-faded rounded-btn" />
            <div className="h-64 bg-surface-faded rounded-card" />
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="space-y-6">
            {isEditing && isCustomerError && activeCustomer && (
              <DetailRefreshBanner
                error={customerError}
                entityLabel="client"
                onRetry={() => refetchCustomer()}
              />
            )}
            <div hidden={activeTab !== 'profile'}>
              <CustomerProfileTab
                register={register}
                control={control}
                errors={errors}
                watchedFirstName={watchedFirstName}
                watchedLastName={watchedLastName}
              />
            </div>

            <div hidden={activeTab !== 'settings'}>
              <CustomerSettingsTab
                register={register}
                isEditing={isEditing}
                notes={notesData ?? []}
                isLoadingNotes={isLoadingNotes}
                isNotesError={isNotesError}
                onRetryNotes={() => refetchNotes()}
                newNote={newNote}
                onNewNoteChange={setNewNote}
                onAddNote={handleAddNote}
                isAddingNote={addNoteMutation.isPending}
                onDeleteNote={handleDeleteNote}
                canAddNote={canAddNote}
                canDeleteNote={canDeleteNote}
              />
            </div>
          </form>
        )}
      </EditorSheetLayout>

      <ConfirmActionDialog
        open={isArchiveDialogOpen}
        onOpenChange={setIsArchiveDialogOpen}
        title={`Archive ${fullName || 'this client'}?`}
        description="Archived clients are hidden from the active client directory and cannot be edited until restored. Their historical appointments and notes are preserved."
        confirmLabel="Archive client"
        pendingLabel="Archiving…"
        isPending={archiveCustomerMutation.isPending}
        errorMessage={archiveError}
        onConfirm={handleConfirmArchive}
      />
    </>
  );
}
