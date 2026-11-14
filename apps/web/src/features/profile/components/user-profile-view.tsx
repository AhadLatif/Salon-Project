'use client';

import { KeyRound, User } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { WorkspaceBreadcrumbs } from '@/components/layout/workspace-breadcrumbs';
import { WorkspaceBackButton } from '@/components/layout/workspace-navigation';
import {
  WORKSPACE_CONTENT_MAIN_CLASS,
  WorkspaceMobileTabRail,
  type WorkspaceSidebarItem,
  WorkspaceSidebarNav,
  type WorkspaceSidebarSection,
} from '@/components/layout/workspace-sidebar-nav';
import { AccountSecurityCard } from './account-security-card';
import { PersonalDetailsCard } from './personal-details-card';

export type ProfileTab = 'personal' | 'security';

export function UserProfileView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');

  const [activeTab, setActiveTab] = useState<ProfileTab>(
    tabParam === 'security' ? 'security' : 'personal',
  );

  useEffect(() => {
    if (tabParam === 'security') {
      setActiveTab('security');
    } else if (tabParam === 'personal') {
      setActiveTab('personal');
    }
  }, [tabParam]);

  const handleTabChange = useCallback(
    (tab: ProfileTab) => {
      setActiveTab(tab);
      const url = tab === 'security' ? '/partner/profile?tab=security' : '/partner/profile';
      router.replace(url, { scroll: false });
    },
    [router],
  );

  const tabItems = useMemo<WorkspaceSidebarItem[]>(
    () => [
      {
        id: 'personal',
        label: 'Personal details',
        icon: User,
        onClick: () => handleTabChange('personal'),
      },
      {
        id: 'security',
        label: 'Account security',
        icon: KeyRound,
        onClick: () => handleTabChange('security'),
      },
    ],
    [handleTabChange],
  );

  const sidebarSections = useMemo<WorkspaceSidebarSection[]>(
    () => [
      {
        id: 'account',
        title: 'Personal account',
        items: tabItems,
      },
    ],
    [tabItems],
  );

  return (
    <div className="space-y-6">
      {/* 1. Mobile Top Header (< md:) */}
      <div className="flex md:hidden items-center justify-between pb-1">
        <div className="flex items-center gap-2">
          <WorkspaceBackButton fallbackHref="/partner/menu" ariaLabel="Go back" />
          <h1 className="text-xl font-bold tracking-tight text-primary">Personal profile</h1>
        </div>
      </div>

      {/* 2. Desktop Top Header (≥ md:) */}
      <div className="hidden md:flex md:flex-col pb-2 space-y-1.5">
        <WorkspaceBreadcrumbs
          items={[
            { label: 'Dashboard', href: '/partner/dashboard' },
            { label: 'Workspace settings', href: '/partner/settings' },
            { label: activeTab === 'security' ? 'Account security' : 'Personal details' },
          ]}
        />
        <h1 className="text-2xl font-bold tracking-tight text-primary">Personal profile</h1>
        <p className="text-xs text-muted-foreground">
          Manage your personal details, contact phone, and account security credentials.
        </p>
      </div>

      {/* 3. Mobile & Tablet (< lg:) Horizontal Pills Rail */}
      <WorkspaceMobileTabRail
        items={tabItems}
        activeId={activeTab}
        ariaLabel="Personal profile sections"
      />

      {/* 4. Desktop (≥ lg:) 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <WorkspaceSidebarNav
          sections={sidebarSections}
          activeId={activeTab}
          ariaLabel="Personal profile navigation"
        />

        {/* Right Active Tab Content */}
        <div className={WORKSPACE_CONTENT_MAIN_CLASS}>
          {activeTab === 'personal' ? <PersonalDetailsCard /> : <AccountSecurityCard />}
        </div>
      </div>
    </div>
  );
}
