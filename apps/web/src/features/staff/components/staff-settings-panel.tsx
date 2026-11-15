'use client';

import {
  Badge,
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@salon/ui';
import { ChevronDown, Crown, Loader2, Plus, Sliders } from 'lucide-react';
import { useMemo, useState } from 'react';
import { RoleWizardView, useBusinessRoles, useCapability } from '@/features/rbac';
import { staffAccess } from '../access';

interface StaffSettingsPanelProps {
  excludeFromAutoAssignment: boolean;
  onToggleAutoAssignment: (value: boolean) => void;
  selectedRoleId?: string | null;
  onSelectRole?: (roleId: string) => void;
}

function isOwnerRole(r: { isSystem?: boolean; name?: string }) {
  return Boolean(r.isSystem && r.name?.toLowerCase() === 'owner');
}

export function StaffSettingsPanel({
  excludeFromAutoAssignment,
  onToggleAutoAssignment,
  selectedRoleId,
  onSelectRole,
}: StaffSettingsPanelProps) {
  const { allowed: canManageRoles } = useCapability(staffAccess.manageRoles);

  const {
    data: roles = [],
    isLoading: isLoadingRoles,
    isError: isRolesError,
    refetch: refetchRoles,
  } = useBusinessRoles(undefined, { enabled: canManageRoles });
  const [internalRole, setInternalRole] = useState('');
  const [isCreateRoleOpen, setIsCreateRoleOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const activeRoleId = (selectedRoleId ?? internalRole) || undefined;

  const currentRole = roles.find((r) => r.id === activeRoleId);
  const isCurrentOwner = Boolean(currentRole && isOwnerRole(currentRole));

  const selectableRoles = useMemo(() => {
    if (isCurrentOwner && currentRole) {
      return [currentRole];
    }
    return roles.filter((r) => !isOwnerRole(r));
  }, [roles, isCurrentOwner, currentRole]);

  function handleRoleChange(roleId: string) {
    if (isCurrentOwner) return;
    setInternalRole(roleId);
    onSelectRole?.(roleId);
  }

  const isCalendarBookingOn = !excludeFromAutoAssignment;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-primary flex items-center gap-2">
          <Sliders className="h-5 w-5" />
          <span>Workspace Settings</span>
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Configure calendar booking availability and access permissions for this team member.
        </p>
      </div>

      {/* Calendar bookings Section */}
      <div className="space-y-3 pb-8 border-b border-border">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <h3 className="text-base font-bold text-primary truncate">Calendar bookings</h3>
            <Badge
              variant={isCalendarBookingOn ? 'success' : 'secondary'}
              className="text-xs shrink-0"
            >
              {isCalendarBookingOn ? 'On' : 'Off'}
            </Badge>
          </div>

          <Switch
            id="calendar-booking-switch"
            checked={isCalendarBookingOn}
            onCheckedChange={() => onToggleAutoAssignment(isCalendarBookingOn)}
            aria-label="Toggle calendar bookings"
          />
        </div>

        <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
          Allow this team member to appear on the calendar and receive appointments from online
          clients and marketplace bookings.
        </p>

        <div>
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline pt-1"
          >
            <span>Advanced options</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${showAdvanced ? 'rotate-180' : ''}`}
            />
          </button>

          {showAdvanced && (
            <div className="mt-3 p-4 rounded-card bg-surface-faded border border-border text-xs text-muted-foreground space-y-2">
              <p className="font-semibold text-primary">Advanced scheduling controls</p>
              <p>
                Booking buffer offsets, automated double-booking limits, and client gender
                preferences can be configured in the catalog service settings.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Permission role Section */}
      <div className="space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-primary">Permission role</h3>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Choose the access level this team member has to the salon workspace.
          </p>
        </div>

        <div className="space-y-3 max-w-xl">
          {isCurrentOwner && (
            <div className="p-3.5 rounded-card bg-surface-faded border border-warning/30 text-xs text-primary flex items-start gap-2.5">
              <Crown className="h-4 w-4 text-warning shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-primary">Account Owner</p>
                <p className="text-muted-foreground mt-0.5">
                  This team member holds the primary Account Owner role for this workspace. Use the
                  Transfer Ownership action from the team list or profile drawer to transfer salon
                  ownership.
                </p>
              </div>
            </div>
          )}

          <Select
            value={activeRoleId}
            onValueChange={handleRoleChange}
            disabled={!canManageRoles || isCurrentOwner}
          >
            <SelectTrigger className="h-11 text-sm rounded-input">
              <SelectValue
                placeholder={
                  !canManageRoles
                    ? 'Managed by business owner'
                    : isLoadingRoles
                      ? 'Loading roles…'
                      : 'Select permission role'
                }
              />
            </SelectTrigger>
            <SelectContent>
              {isLoadingRoles ? (
                <div className="flex items-center justify-center p-4 gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span>Loading salon roles…</span>
                </div>
              ) : isRolesError ? (
                <div className="p-3 text-xs text-center space-y-1.5">
                  <p className="text-danger font-medium">Failed to load roles</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => refetchRoles()}
                    className="text-2xs h-7 px-2.5 rounded-btn cursor-pointer"
                  >
                    Retry
                  </Button>
                </div>
              ) : selectableRoles.length === 0 ? (
                <div className="p-3 text-xs text-muted-foreground text-center">No roles found</div>
              ) : (
                selectableRoles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-sm">{r.name}</p>
                        {r.isSystem && (
                          <span className="text-3xs font-semibold px-1.5 py-0.2 rounded-pill bg-surface-faded border border-border text-muted-foreground">
                            System
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1">
                        {r.description ||
                          (r.isSystem && r.name.toLowerCase() === 'owner'
                            ? 'Full superadmin access to all salon operations'
                            : 'Configured workspace permissions')}
                      </p>
                    </div>
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>

          {canManageRoles && !isCurrentOwner && (
            <button
              type="button"
              onClick={() => setIsCreateRoleOpen(true)}
              className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline pt-2 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add new permission role</span>
            </button>
          )}
        </div>
      </div>

      {/* In-Place Fullscreen Role Creation Wizard (Preserves Team Member Form Draft) */}
      {isCreateRoleOpen && (
        <RoleWizardView
          onClose={() => setIsCreateRoleOpen(false)}
          onCreated={(newRole) => {
            handleRoleChange(newRole.id);
            setIsCreateRoleOpen(false);
          }}
        />
      )}
    </div>
  );
}
