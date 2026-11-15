'use client';

import { Clock, MapPin, Scissors, Sliders, User } from 'lucide-react';
import {
  WorkspaceMobileTabRail,
  type WorkspaceSidebarItem,
} from '@/components/layout/workspace-sidebar-nav';
import type { EditorTab } from './staff-editor-sidebar';

interface StaffEditorMobileTabsProps {
  activeTab: EditorTab;
  onSelectTab: (tab: EditorTab) => void;
  selectedServicesCount: number;
  selectedBranchesCount?: number;
  canManageWages?: boolean;
}

export function StaffEditorMobileTabs({
  activeTab,
  onSelectTab,
  selectedServicesCount,
  selectedBranchesCount = 1,
}: StaffEditorMobileTabsProps) {
  const items: WorkspaceSidebarItem[] = [
    { id: 'profile', label: 'Profile', icon: User, onClick: () => onSelectTab('profile') },
    {
      id: 'services',
      label: 'Services',
      icon: Scissors,
      badge: selectedServicesCount > 0 ? selectedServicesCount : undefined,
      onClick: () => onSelectTab('services'),
    },
    {
      id: 'branches',
      label: 'Locations',
      icon: MapPin,
      badge: selectedBranchesCount > 0 ? selectedBranchesCount : undefined,
      onClick: () => onSelectTab('branches'),
    },
    { id: 'settings', label: 'Settings', icon: Sliders, onClick: () => onSelectTab('settings') },
    { id: 'shifts', label: 'Working hours', icon: Clock, onClick: () => onSelectTab('shifts') },
  ];

  return (
    <WorkspaceMobileTabRail items={items} activeId={activeTab} ariaLabel="Team member sections" />
  );
}
