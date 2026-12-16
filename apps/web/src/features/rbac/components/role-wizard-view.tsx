'use client';

import { Button, Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import { AlertCircle, ChevronRight, Loader2 } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useActiveBusiness } from '@/features/business/context';
import { RbacApiError } from '../api';
import {
  useAssignMemberRole,
  useBusinessRoles,
  useCreateCustomRole,
  usePermissionsCatalog,
  useRoleDetails,
} from '../hooks';
import type { Role } from '../types';
import { RoleWizardMembersStep } from './role-wizard-members-step';
import { RoleWizardNameStep } from './role-wizard-name-step';
import { RoleWizardPermissionsStep } from './role-wizard-permissions-step';

type WizardStep = 1 | 2 | 3;

export interface RoleWizardViewProps {
  onClose?: () => void;
  onCreated?: (role: Role) => void;
  defaultReturnUrl?: string;
}

export function RoleWizardView({ onClose, onCreated, defaultReturnUrl }: RoleWizardViewProps = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeBusiness } = useActiveBusiness();
  const duplicateFromId = searchParams.get('duplicateFrom');
  const returnUrl = searchParams.get('returnUrl') || defaultReturnUrl;

  const [step, setStep] = useState<WizardStep>(1);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [nameError, setNameError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [roleProgress, setRoleProgress] = useState<{
    role: Role;
    assignedCount: number;
    pendingMemberIds: string[];
  } | null>(null);
  const savingRef = useRef(false);

  // Queries
  const {
    data: catalog = [],
    isLoading: isLoadingCatalog,
    isError: isCatalogError,
    error: catalogError,
    refetch: refetchCatalog,
  } = usePermissionsCatalog();

  const {
    data: roles = [],
    isLoading: isLoadingRoles,
    isError: isRolesError,
    error: rolesError,
    refetch: refetchRoles,
  } = useBusinessRoles();

  const { data: duplicateRole } = useRoleDetails(duplicateFromId);

  // Mutations
  const createMutation = useCreateCustomRole();
  const assignRoleMutation = useAssignMemberRole();

  // Pre-fill if duplicating from existing role
  useEffect(() => {
    if (duplicateRole) {
      setName(`${duplicateRole.name} (Copy)`);
      setDescription(duplicateRole.description ?? '');
      setSelectedCodes(duplicateRole.permissions ?? []);
    }
  }, [duplicateRole]);

  // Handle Step 1 Validation
  function handleContinueFromStep1() {
    setNameError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('Please enter a name for the permission role.');
      return;
    }
    if (trimmed.length > 50) {
      setNameError('Role name cannot exceed 50 characters.');
      return;
    }
    setStep(2);
  }

  // Handle Step 2 Toggles
  function handleToggleCode(code: string) {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  }

  function handleToggleArea(areaId: string, enableAll: boolean) {
    const areaPrefixes =
      areaId === 'calendar'
        ? ['appointment.', 'schedule.']
        : areaId === 'sales'
          ? ['payment.']
          : areaId === 'clients'
            ? ['customer.']
            : areaId === 'reports'
              ? ['report.', 'analytics.']
              : areaId === 'team'
                ? ['staff.']
                : areaId === 'catalog'
                  ? ['service.']
                  : areaId === 'online_profile'
                    ? ['business.profile', 'marketplace.']
                    : areaId === 'marketing'
                      ? ['marketing.']
                      : areaId === 'payments_and_wallet'
                        ? ['payment.payout', 'payment.settings']
                        : ['branch.', 'business.', 'rbac.'];

    const areaCodes = catalog
      .filter((p) => areaPrefixes.some((pref) => p.code.toLowerCase().startsWith(pref)))
      .map((p) => p.code);

    setSelectedCodes((prev) => {
      const set = new Set(prev);
      for (const code of areaCodes) {
        if (enableAll) {
          set.add(code);
        } else {
          set.delete(code);
        }
      }
      return Array.from(set);
    });
  }

  // Handle Step 3 Member Selection
  function handleToggleMember(memberId: string) {
    setSelectedMemberIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId],
    );
  }

  // Final Submission
  async function handleSave() {
    if (savingRef.current) return;
    if (roleProgress && roleProgress.role.businessId !== activeBusiness?.id) {
      setSubmitError('Switch back to the role’s workspace to retry assignments.');
      return;
    }
    savingRef.current = true;
    setIsSaving(true);
    setSubmitError(null);
    try {
      const createdRole =
        roleProgress?.role ??
        (await createMutation.mutateAsync({
          name: name.trim(),
          description: description.trim() || null,
          permissions: selectedCodes,
        }));
      const memberIds = roleProgress?.pendingMemberIds ?? selectedMemberIds;
      const results = await Promise.allSettled(
        memberIds.map((memberId) =>
          assignRoleMutation.mutateAsync({ memberId, roleId: createdRole.id }),
        ),
      );
      const pendingMemberIds = memberIds.filter(
        (_, index) => results[index]?.status === 'rejected',
      );
      const assignedCount =
        (roleProgress?.assignedCount ?? 0) + memberIds.length - pendingMemberIds.length;

      if (pendingMemberIds.length) {
        setRoleProgress({ role: createdRole, assignedCount, pendingMemberIds });
        const failed = results.find((result) => result.status === 'rejected');
        const detail = failed?.reason instanceof Error ? ` ${failed.reason.message}` : '';
        setSubmitError(
          `Role created. Assigned to ${assignedCount} of ${assignedCount + pendingMemberIds.length} selected team members.${detail}`,
        );
        return;
      }

      toast.success(
        assignedCount > 0
          ? `Permission role "${createdRole.name}" created and assigned to ${assignedCount} team member(s).`
          : `Permission role "${createdRole.name}" created successfully.`,
      );
      if (onCreated) {
        onCreated(createdRole);
      }
      if (onClose) {
        onClose();
        return;
      }
      if (returnUrl) {
        router.push(returnUrl);
        return;
      }
      router.push('/partner/roles');
    } catch (err) {
      if (err instanceof RbacApiError) {
        setSubmitError(err.message);
      } else if (err instanceof Error) {
        setSubmitError(err.message);
      } else {
        setSubmitError('Failed to create permission role.');
      }
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  function handleClose() {
    if (savingRef.current) return;
    if (onClose) {
      onClose();
      return;
    }
    if (returnUrl) {
      router.push(returnUrl);
      return;
    }
    router.push('/partner/roles');
  }

  return (
    <Sheet open={true} onOpenChange={(open) => !open && handleClose()}>
      <SheetContent
        side="fullscreen"
        hideCloseButton
        className="p-0 border-0 bg-surface flex flex-col h-full overflow-hidden"
      >
        <SheetTitle className="sr-only">Add permission role</SheetTitle>
        <SheetDescription className="sr-only">
          Create a new permission role with granular access permissions.
        </SheetDescription>

        {/* 1. Top Segmented Progress Bar */}
        <div className="grid grid-cols-3 gap-1.5 w-full bg-border/40 h-1 shrink-0 px-1 pt-1">
          <div
            className={`h-1 rounded-full transition-colors duration-200 ${
              step >= 1 ? 'bg-primary' : 'bg-transparent'
            }`}
          />
          <div
            className={`h-1 rounded-full transition-colors duration-200 ${
              step >= 2 ? 'bg-primary' : 'bg-transparent'
            }`}
          />
          <div
            className={`h-1 rounded-full transition-colors duration-200 ${
              step >= 3 ? 'bg-primary' : 'bg-transparent'
            }`}
          />
        </div>

        {/* 2. Top Header with Step Trail & Navigation Buttons */}
        <header className="px-4 sm:px-8 py-4 border-b border-border flex items-center justify-between gap-4 shrink-0 bg-surface">
          {/* Step Trail */}
          <nav
            className="flex items-center gap-1.5 text-xs font-semibold select-none overflow-x-auto scrollbar-none"
            aria-label="Wizard Steps"
          >
            <button
              type="button"
              onClick={() => setStep(1)}
              disabled={isSaving || Boolean(roleProgress)}
              className={`transition-colors cursor-pointer ${
                step === 1 ? 'text-primary font-bold' : 'text-muted-foreground hover:text-primary'
              }`}
            >
              Add permission role
            </button>

            <ChevronRight className="h-3 w-3 text-muted-foreground/60 shrink-0" />

            <button
              type="button"
              onClick={() => name.trim() && setStep(2)}
              disabled={!name.trim() || isSaving || Boolean(roleProgress)}
              className={`transition-colors ${
                !name.trim()
                  ? 'opacity-40 cursor-not-allowed text-muted-foreground'
                  : step === 2
                    ? 'text-primary font-bold cursor-pointer'
                    : 'text-muted-foreground hover:text-primary cursor-pointer'
              }`}
            >
              Choose permissions
            </button>

            <ChevronRight className="h-3 w-3 text-muted-foreground/60 shrink-0" />

            <button
              type="button"
              onClick={() => name.trim() && setStep(3)}
              disabled={!name.trim() || isSaving || Boolean(roleProgress)}
              className={`transition-colors ${
                !name.trim()
                  ? 'opacity-40 cursor-not-allowed text-muted-foreground'
                  : step === 3
                    ? 'text-primary font-bold cursor-pointer'
                    : 'text-muted-foreground hover:text-primary cursor-pointer'
              }`}
            >
              Choose team members
            </button>
          </nav>

          {/* Top Right Buttons */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClose}
              disabled={isSaving}
              className="rounded-btn text-xs font-semibold h-9 px-4 cursor-pointer"
            >
              Close
            </Button>

            {step < 3 ? (
              <Button
                type="button"
                size="sm"
                onClick={step === 1 ? handleContinueFromStep1 : () => setStep(3)}
                className="rounded-btn text-xs font-semibold h-9 px-5 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer shadow-sm"
              >
                Continue
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={handleSave}
                disabled={isSaving}
                className="rounded-btn text-xs font-semibold h-9 px-5 gap-1.5 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer shadow-sm"
              >
                {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isSaving ? 'Saving…' : roleProgress ? 'Retry assignments' : 'Save'}</span>
              </Button>
            )}
          </div>
        </header>

        {/* 3. Wizard Content Body */}
        <main className="flex-1 px-4 sm:px-8 overflow-y-auto">
          {submitError && (
            <div
              role="alert"
              className="max-w-xl mx-auto mt-6 rounded-input border border-danger/30 bg-danger/5 p-3.5 flex items-start gap-2.5 text-xs text-danger"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <p>{submitError}</p>
            </div>
          )}

          {isLoadingCatalog || isLoadingRoles ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-xs text-muted-foreground font-semibold">
                Loading workspace configuration…
              </p>
            </div>
          ) : isCatalogError || isRolesError ? (
            <div className="max-w-xl mx-auto mt-8 rounded-card border border-danger/30 bg-danger/5 p-6 text-center space-y-3">
              <AlertCircle className="h-8 w-8 text-danger mx-auto" />
              <h3 className="text-sm font-bold text-primary">Unable to load configuration</h3>
              <p className="text-xs text-muted-foreground">
                {(catalogError as Error)?.message ||
                  (rolesError as Error)?.message ||
                  'Failed to fetch catalog.'}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  refetchCatalog();
                  refetchRoles();
                }}
                className="rounded-btn text-xs font-semibold h-8 px-4 cursor-pointer"
              >
                Try again
              </Button>
            </div>
          ) : step === 1 ? (
            <RoleWizardNameStep
              name={name}
              description={description}
              onNameChange={setName}
              onDescriptionChange={setDescription}
              error={nameError}
            />
          ) : null}

          {step === 2 && (
            <RoleWizardPermissionsStep
              catalog={catalog}
              selectedCodes={selectedCodes}
              onToggleCode={handleToggleCode}
              onToggleArea={handleToggleArea}
            />
          )}

          {step === 3 && (
            <RoleWizardMembersStep
              roles={roles}
              selectedMemberIds={roleProgress?.pendingMemberIds ?? selectedMemberIds}
              isSelectionLocked={isSaving || Boolean(roleProgress)}
              onToggleMember={handleToggleMember}
            />
          )}
        </main>
      </SheetContent>
    </Sheet>
  );
}
