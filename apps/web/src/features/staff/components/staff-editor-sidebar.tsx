'use client';

import { Badge, Button } from '@salon/ui';
import { Clock, MapPin, Scissors, Sliders, User, UserCheck, UserX } from 'lucide-react';
import {
  WorkspaceSidebarNav,
  type WorkspaceSidebarSection,
} from '@/components/layout/workspace-sidebar-nav';
import type { StaffMemberDetail } from '../types';

export type EditorTab = 'profile' | 'services' | 'branches' | 'settings' | 'shifts';

export const VALID_STAFF_EDITOR_TABS: readonly EditorTab[] = [
  'profile',
  'services',
  'branches',
  'settings',
  'shifts',
];

interface StaffEditorSidebarProps {
  activeTab: EditorTab;
  onSelectTab: (tab: EditorTab) => void;
  selectedServicesCount: number;
  selectedBranchesCount?: number;
  isEditing: boolean;
  member?: StaffMemberDetail | null;
  onToggleStatus?: () => void;
  isTogglingStatus?: boolean;
  isOwnerMember?: boolean;
  canManageWages?: boolean;
}

export function StaffEditorSidebar({
  activeTab,
  onSelectTab,
  selectedServicesCount,
  selectedBranchesCount = 1,
  isEditing,
  member,
  onToggleStatus,
  isTogglingStatus,
  isOwnerMember = false,
}: StaffEditorSidebarProps) {
  const sections: WorkspaceSidebarSection[] = [
    {
      id: 'personal',
      title: 'Personal',
      items: [
        {
          id: 'profile',
          label: 'Profile',
          icon: User,
          onClick: () => onSelectTab('profile'),
        },
      ],
    },
    {
      id: 'workspace',
      title: 'Workspace',
      items: [
        {
          id: 'services',
          label: 'Services',
          icon: Scissors,
          badge: selectedServicesCount,
          onClick: () => onSelectTab('services'),
        },
        {
          id: 'branches',
          label: 'Locations',
          icon: MapPin,
          badge: selectedBranchesCount,
          onClick: () => onSelectTab('branches'),
        },
        {
          id: 'settings',
          label: 'Settings',
          icon: Sliders,
          onClick: () => onSelectTab('settings'),
        },
      ],
    },
    {
      id: 'schedule',
      title: 'Schedule',
      items: [
        {
          id: 'shifts',
          label: 'Working hours',
          icon: Clock,
          onClick: () => onSelectTab('shifts'),
        },
      ],
    },
  ];

  const statusCard =
    isEditing && member ? (
      <div className="p-4 rounded-card border border-border bg-surface text-xs space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground font-medium">Account status</span>
          <Badge variant={member.status === 'active' ? 'success' : 'muted'} className="capitalize">
            {member.status === 'inactive' ? 'Archived' : member.status}
          </Badge>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onToggleStatus}
          disabled={isTogglingStatus || (member.status === 'active' && isOwnerMember)}
          title={
            member.status === 'active' && isOwnerMember
              ? 'The business owner cannot be deactivated'
              : undefined
          }
          className={`w-full rounded-btn text-xs font-semibold gap-1.5 h-9 ${
            member.status === 'active'
              ? isOwnerMember
                ? 'opacity-60 cursor-not-allowed text-muted-foreground'
                : 'text-danger hover:bg-danger-subtle border-danger/30'
              : 'text-primary hover:bg-surface-faded'
          }`}
        >
          {member.status === 'active' ? (
            <>
              <UserX className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isOwnerMember ? 'Owner cannot be deactivated' : 'Deactivate member'}</span>
            </>
          ) : (
            <>
              <UserCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Reactivate member</span>
            </>
          )}
        </Button>
      </div>
    ) : null;

  return (
    <WorkspaceSidebarNav
      sections={sections}
      activeId={activeTab}
      ariaLabel="Team member sections"
      footerSlot={statusCard}
    />
  );
}
