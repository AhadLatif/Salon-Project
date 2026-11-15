'use client';

import type { ReactNode } from 'react';
import type { EditorTabGroup } from './editor-sheet-layout';
import { WorkspaceSidebarNav, type WorkspaceSidebarSection } from './workspace-sidebar-nav';

interface EditorSheetDesktopSidebarProps<T extends string> {
  groupedTabs: EditorTabGroup<T>[];
  activeTab: T;
  onSelectTab: (tab: T) => void;
  sidebarExtra?: ReactNode;
}

export function EditorSheetDesktopSidebar<T extends string>({
  groupedTabs,
  activeTab,
  onSelectTab,
  sidebarExtra,
}: EditorSheetDesktopSidebarProps<T>) {
  const sections: WorkspaceSidebarSection[] = groupedTabs.map((group, idx) => ({
    id: group.title || `group-${idx}`,
    title: group.title,
    items: group.items.map((tab) => ({
      id: tab.id,
      label: tab.label,
      icon: tab.icon,
      badge: tab.badgeCount !== undefined && tab.badgeCount > 0 ? tab.badgeCount : undefined,
      disabled: tab.disabled,
      onClick: () => onSelectTab(tab.id),
    })),
  }));

  return (
    <WorkspaceSidebarNav
      sections={sections}
      activeId={activeTab}
      ariaLabel="Editor sections"
      footerSlot={sidebarExtra}
    />
  );
}
