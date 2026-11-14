'use client';

import type { FieldErrors, UseFormRegister, UseFormSetValue, UseFormWatch } from 'react-hook-form';
import type { StaffMemberDetail } from '../types';
import { StaffBranchesPanel } from './staff-branches-panel';
import type { StaffProfileFormValues } from './staff-editor-schema';
import type { EditorTab } from './staff-editor-sidebar';
import { StaffProfilePanel } from './staff-profile-panel';
import { StaffServicesPanel } from './staff-services-panel';
import { StaffSettingsPanel } from './staff-settings-panel';
import { StaffShiftsPanel } from './staff-shifts-panel';

interface StaffEditorFormPanelsProps {
  activeTab: EditorTab;
  isReadOnly: boolean;
  isEditing: boolean;
  staffMemberId?: string;
  member?: StaffMemberDetail;
  register: UseFormRegister<StaffProfileFormValues>;
  watch: UseFormWatch<StaffProfileFormValues>;
  setValue: UseFormSetValue<StaffProfileFormValues>;
  errors: FieldErrors<StaffProfileFormValues>;
  selectedServiceIds: Set<string>;
  onChangeSelectedServices: (ids: Set<string>) => void;
  selectedBranchIds: Set<string>;
  onChangeSelectedBranches: (ids: Set<string>) => void;
  primaryBranchId?: string;
  onChangePrimaryBranch: (id: string | undefined) => void;
  selectedRoleId?: string | null;
  onSelectRole: (roleId: string) => void;
}

export function StaffEditorFormPanels({
  activeTab,
  isReadOnly,
  isEditing,
  staffMemberId,
  member,
  register,
  watch,
  setValue,
  errors,
  selectedServiceIds,
  onChangeSelectedServices,
  selectedBranchIds,
  onChangeSelectedBranches,
  primaryBranchId,
  onChangePrimaryBranch,
  selectedRoleId,
  onSelectRole,
}: StaffEditorFormPanelsProps) {
  return (
    <fieldset disabled={isReadOnly} className="border-0 p-0 m-0 min-w-0 contents">
      <div hidden={activeTab !== 'profile'}>
        <StaffProfilePanel
          register={register}
          watch={watch}
          setValue={setValue}
          errors={errors}
          isEditing={isEditing}
          member={member}
        />
      </div>

      <div hidden={activeTab !== 'services'}>
        <StaffServicesPanel
          selectedIds={selectedServiceIds}
          onChangeSelectedIds={onChangeSelectedServices}
        />
      </div>

      <div hidden={activeTab !== 'branches'}>
        <StaffBranchesPanel
          selectedBranchIds={selectedBranchIds}
          onChangeSelectedBranches={onChangeSelectedBranches}
          primaryBranchId={primaryBranchId}
          onChangePrimaryBranch={onChangePrimaryBranch}
        />
      </div>

      <div hidden={activeTab !== 'settings'}>
        <StaffSettingsPanel
          excludeFromAutoAssignment={watch('excludeFromAutoAssignment')}
          onToggleAutoAssignment={(val) =>
            setValue('excludeFromAutoAssignment', val, {
              shouldValidate: true,
              shouldDirty: true,
            })
          }
          selectedRoleId={selectedRoleId ?? undefined}
          onSelectRole={onSelectRole}
        />
      </div>

      <div hidden={activeTab !== 'shifts'}>
        <StaffShiftsPanel staffMemberId={staffMemberId} />
      </div>
    </fieldset>
  );
}
