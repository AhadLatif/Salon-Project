'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Shield, Sliders } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { FieldErrors, FieldPath } from 'react-hook-form';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { EditorSheetLayout, type EditorTabGroup } from '@/components/layout/editor-sheet-layout';
import { RbacApiError } from '../api';
import {
  useCreateCustomRole,
  usePermissionsCatalog,
  useRoleDetails,
  useUpdateRolePermissions,
} from '../hooks';
import {
  DEFAULT_ROLE_VALUES,
  FIELD_TO_TAB,
  type RoleEditorTab,
  type RoleFormValues,
  roleFormSchema,
} from '../schema';
import { RoleDeleteDialog } from './role-delete-dialog';
import { RoleEditorGeneralPanel } from './role-editor-general-panel';
import { RoleEditorPermissionsPanel } from './role-editor-permissions-panel';
import { RoleStatusCard } from './role-status-card';

interface RoleEditorViewProps {
  roleId?: string;
}

const ROLE_EDITOR_TABS: EditorTabGroup<RoleEditorTab>[] = [
  {
    title: 'Configuration',
    items: [
      { id: 'general', label: 'General info', icon: Shield },
      { id: 'permissions', label: 'Permissions matrix', icon: Sliders },
    ],
  },
];

const serverToForm: ReadonlyMap<string, FieldPath<RoleFormValues>> = new Map([
  ['name', 'name'],
  ['description', 'description'],
  ['permissions', 'permissions'],
]);

export function RoleEditorView({ roleId }: RoleEditorViewProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<RoleEditorTab>('general');
  const [formError, setFormError] = useState<string | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const isEditing = Boolean(roleId);

  // Queries
  const {
    data: activeRole,
    isLoading: isLoadingRole,
    isError: isRoleError,
  } = useRoleDetails(roleId ?? null);

  const { data: catalog = [], isLoading: isLoadingCatalog } = usePermissionsCatalog();

  // Mutations
  const createMutation = useCreateCustomRole();
  const updatePermissionsMutation = useUpdateRolePermissions();

  const form = useForm<RoleFormValues>({
    resolver: zodResolver(roleFormSchema),
    mode: 'onBlur',
    defaultValues: DEFAULT_ROLE_VALUES,
  });

  const {
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { isSubmitting, isDirty },
  } = form;

  const hydratedRoleIdRef = useRef<string | null>(null);

  // Hydrate once per role; preserve dirty edits across background refetches (FE-10)
  useEffect(() => {
    if (!isEditing) {
      hydratedRoleIdRef.current = null;
      return;
    }
    if (!activeRole) return;
    const isOwnerRole = Boolean(activeRole.isSystem && activeRole.name.toLowerCase() === 'owner');
    if (isOwnerRole && catalog.length === 0) return;

    const mappedValues: RoleFormValues = {
      name: activeRole.name,
      description: activeRole.description ?? '',
      permissions: isOwnerRole ? catalog.map((p) => p.code) : (activeRole.permissions ?? []),
    };

    if (hydratedRoleIdRef.current !== activeRole.id) {
      hydratedRoleIdRef.current = activeRole.id;
      reset(mappedValues);
    } else {
      reset(mappedValues, { keepDirtyValues: true, keepErrors: true });
    }
  }, [activeRole, isEditing, reset, catalog]);

  // Automatic Tab Reveal on Validation Error
  function onInvalid(errors: FieldErrors<RoleFormValues>) {
    const firstErrorKey = Object.keys(errors)[0] as keyof RoleFormValues;
    if (firstErrorKey && FIELD_TO_TAB[firstErrorKey]) {
      setActiveTab(FIELD_TO_TAB[firstErrorKey]);
    }
  }

  async function onSubmit(data: RoleFormValues) {
    setFormError(null);

    const isOwner = Boolean(activeRole?.isSystem && activeRole?.name.toLowerCase() === 'owner');
    if (isOwner) {
      toast.error('The Owner role has implicit superadmin privileges and cannot be modified.');
      return;
    }

    try {
      if (isEditing && roleId) {
        await updatePermissionsMutation.mutateAsync({
          roleId,
          payload: {
            name: activeRole?.isSystem ? undefined : data.name,
            description: activeRole?.isSystem ? undefined : data.description || null,
            permissions: data.permissions,
          },
        });
        toast.success(`Role "${data.name}" updated successfully.`);
        router.push('/partner/roles');
      } else {
        await createMutation.mutateAsync({
          name: data.name,
          description: data.description || null,
          permissions: data.permissions,
        });
        toast.success(`Custom role "${data.name}" created successfully.`);
        router.push('/partner/roles');
      }
    } catch (err: unknown) {
      if (err instanceof RbacApiError) {
        if (err.status === 409) {
          setError('name', {
            type: 'server',
            message: 'A role with this name already exists in your salon.',
          });
          setActiveTab('general');
          return;
        }

        if (err.details) {
          for (const [backendField, message] of Object.entries(err.details)) {
            const mappedTab = FIELD_TO_TAB[backendField];
            if (mappedTab) setActiveTab(mappedTab);
            const formField = serverToForm.get(backendField);
            if (formField) {
              setError(formField, { type: 'server', message });
            } else {
              setError('root.server', { type: 'server', message });
            }
          }
        }
        setFormError(err.message);
      } else {
        setFormError('An unexpected error occurred while saving the role.');
      }
    }
  }

  const roleName = watch('name') || (isEditing ? activeRole?.name : 'New Role');
  const selectedPermissionsCount = watch('permissions')?.length || 0;
  const isOwner = Boolean(activeRole?.isSystem && activeRole?.name.toLowerCase() === 'owner');

  return (
    <>
      <EditorSheetLayout<RoleEditorTab>
        title={isEditing ? `Edit: ${roleName}` : 'Create Custom Role'}
        badge={
          isEditing && activeRole
            ? {
                label: activeRole.isSystem ? 'System' : 'Custom',
                variant: activeRole.isSystem ? 'secondary' : 'default',
              }
            : undefined
        }
        isSubmitting={isSubmitting}
        isDirty={isDirty && !isOwner}
        isSubmitDisabled={
          isLoadingCatalog ||
          (isEditing && (isLoadingRole || isRoleError || !activeRole)) ||
          isOwner ||
          (isEditing && !isDirty)
        }
        submitLabel={isOwner ? 'Owner Protected' : isEditing ? 'Save changes' : 'Create role'}
        submittingLabel="Saving role…"
        onSubmit={handleSubmit(onSubmit, onInvalid)}
        backHref="/partner/roles"
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        tabs={ROLE_EDITOR_TABS}
        sidebarExtra={
          <RoleStatusCard
            role={activeRole}
            permissionsCount={selectedPermissionsCount}
            onRequestDelete={() => setIsDeleteDialogOpen(true)}
          />
        }
      >
        {isLoadingRole || isLoadingCatalog ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-xs text-muted-foreground font-semibold">
              Loading role configuration…
            </p>
          </div>
        ) : isRoleError ? (
          <div className="p-6 rounded-card border border-danger/30 bg-danger/5 text-center space-y-3">
            <h3 className="text-sm font-bold text-primary">Role not found</h3>
            <p className="text-xs text-muted-foreground">
              The requested role could not be located in this business.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {formError && (
              <div className="p-4 rounded-input border border-danger/30 bg-danger/5 text-xs text-danger font-medium">
                {formError}
              </div>
            )}

            <div hidden={activeTab !== 'general'}>
              <RoleEditorGeneralPanel form={form} existingRole={activeRole} />
            </div>

            <div hidden={activeTab !== 'permissions'}>
              <RoleEditorPermissionsPanel form={form} catalog={catalog} existingRole={activeRole} />
            </div>
          </div>
        )}
      </EditorSheetLayout>

      {/* Delete Confirmation Dialog */}
      <RoleDeleteDialog
        role={activeRole ?? null}
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onDeleted={() => router.push('/partner/roles')}
      />
    </>
  );
}
