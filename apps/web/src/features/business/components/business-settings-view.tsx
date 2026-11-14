'use client';

import { Badge, Button } from '@salon/ui';
import { ArrowLeft, LayoutGrid, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { type ComponentType, useMemo } from 'react';
import { WorkspaceBreadcrumbs } from '@/components/layout/workspace-breadcrumbs';
import { WorkspaceBackButton } from '@/components/layout/workspace-navigation';
import {
  WORKSPACE_CONTENT_MAIN_CLASS,
  WorkspaceMobileTabRail,
  type WorkspaceSidebarItem,
  WorkspaceSidebarNav,
  type WorkspaceSidebarSection,
} from '@/components/layout/workspace-sidebar-nav';
import { useSession } from '@/features/auth/session';
import { AccountSecurityCard } from '@/features/profile/components/account-security-card';
import { PersonalDetailsCard } from '@/features/profile/components/personal-details-card';
import { useCapability, useMyPermissions } from '@/features/rbac';
import { useActiveBusiness } from '../context';
import { BusinessProfileSettingsCard } from './business-profile-settings-card';
import {
  type HubBlock,
  HubRenderer,
  type HubResolveContext,
  isHubEntryPermitted,
  resolveHubBlocks,
} from './hub';
import {
  DEFAULT_PARTNER_SETTINGS_BLOCKS,
  EXTERNAL_WORKSPACE_SETTINGS_ITEMS,
  resolveSettingsViewMode,
  SETTINGS_TABS,
  type SettingsTabDefinition,
  type SettingsViewMode,
} from './settings';

export interface BusinessSettingsViewProps {
  /** Optional explicit initial view override (e.g. in tests or embedded routes). */
  initialTab?: SettingsViewMode;
  /** Extensible settings hub blocks config. */
  blocks?: readonly HubBlock[];
  /** Extensible inline tabs hosted inside /partner/settings. */
  tabs?: readonly SettingsTabDefinition[];
}

export interface SettingsPanelProps {
  isReadOnly: boolean;
}

const PersonalDetailsPanel: ComponentType<SettingsPanelProps> = () => <PersonalDetailsCard />;
const AccountSecurityPanel: ComponentType<SettingsPanelProps> = () => <AccountSecurityCard />;

const SETTINGS_PANELS: Readonly<Record<string, ComponentType<SettingsPanelProps>>> = {
  business: BusinessProfileSettingsCard,
  personal: PersonalDetailsPanel,
  security: AccountSecurityPanel,
};

export function BusinessSettingsView({
  initialTab,
  blocks = DEFAULT_PARTNER_SETTINGS_BLOCKS,
  tabs = SETTINGS_TABS,
}: BusinessSettingsViewProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { partnerSession } = useSession();
  const { activeBusiness, businesses = [], activeBranch, branches = [] } = useActiveBusiness();
  const { data: myPermissions, isLoading: isPermissionsLoading } = useMyPermissions();
  const { allowed: canUpdateBusiness } = useCapability('business.update');

  const tabParam = searchParams?.get('tab');
  const activeMode: SettingsViewMode = initialTab ?? resolveSettingsViewMode(tabParam, tabs);

  const permissionContext = useMemo(
    () =>
      myPermissions
        ? {
            isOwner: myPermissions.isOwner,
            permissions: myPermissions.permissions,
          }
        : null,
    [myPermissions],
  );

  const resolveContext = useMemo<HubResolveContext>(
    () => ({
      activeBusiness,
      businesses,
      activeBranch,
      branches,
      user: partnerSession?.user ?? null,
      permissionContext,
      pathname,
      activeTab: activeMode === 'hub' ? null : activeMode,
    }),
    [
      activeBusiness,
      businesses,
      activeBranch,
      branches,
      partnerSession?.user,
      permissionContext,
      pathname,
      activeMode,
    ],
  );

  const resolvedHubBlocks = useMemo(
    () => resolveHubBlocks(blocks, resolveContext),
    [blocks, resolveContext],
  );

  const visibleTabs = useMemo(
    () => tabs.filter((tab) => isHubEntryPermitted(tab.policy, permissionContext)),
    [tabs, permissionContext],
  );

  const visibleExternalLinks = useMemo(
    () =>
      EXTERNAL_WORKSPACE_SETTINGS_ITEMS.filter((item) =>
        isHubEntryPermitted(item.policy, permissionContext),
      ),
    [permissionContext],
  );

  const workspaceTabs = useMemo(
    () => visibleTabs.filter((t) => !t.group || t.group === 'workspace'),
    [visibleTabs],
  );

  const personalTabs = useMemo(
    () => visibleTabs.filter((t) => t.group === 'personal'),
    [visibleTabs],
  );

  const sidebarSections = useMemo<WorkspaceSidebarSection[]>(() => {
    const sections: WorkspaceSidebarSection[] = [
      {
        id: 'overview',
        items: [
          {
            id: 'hub',
            label: 'All settings',
            icon: LayoutGrid,
            href: '/partner/settings',
          },
        ],
      },
    ];

    if (workspaceTabs.length > 0) {
      sections.push({
        id: 'workspace',
        title: 'Workspace',
        items: workspaceTabs.map((tab) => ({
          id: tab.id,
          label: tab.label,
          icon: tab.icon,
          href: tab.href,
        })),
      });
    }

    if (personalTabs.length > 0) {
      sections.push({
        id: 'personal',
        title: 'Account',
        items: personalTabs.map((tab) => ({
          id: tab.id,
          label: tab.label,
          icon: tab.icon,
          href: tab.href,
        })),
      });
    }

    if (visibleExternalLinks.length > 0) {
      sections.push({
        id: 'shortcuts',
        title: 'Shortcuts',
        items: visibleExternalLinks.flatMap((item) =>
          item.target.type === 'route'
            ? [
                {
                  id: item.id,
                  label: item.label,
                  icon: item.icon,
                  href: item.target.href,
                },
              ]
            : [],
        ),
      });
    }

    return sections;
  }, [workspaceTabs, personalTabs, visibleExternalLinks]);

  const mobileTabItems = useMemo<WorkspaceSidebarItem[]>(
    () => [
      {
        id: 'hub',
        label: 'Overview',
        icon: LayoutGrid,
        href: '/partner/settings',
      },
      ...visibleTabs.map((tab) => ({
        id: tab.id,
        label: tab.label,
        icon: tab.icon,
        href: tab.href,
      })),
    ],
    [visibleTabs],
  );

  if (activeMode === 'hub') {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-6">
        {/* Mobile Top Header (< md:) */}
        <div className="flex md:hidden items-center justify-between gap-2 pb-1">
          <div className="flex items-center gap-2 min-w-0">
            <WorkspaceBackButton fallbackHref="/partner/menu" ariaLabel="Go back" />
            <h1 className="text-xl font-bold tracking-tight text-primary text-balance">
              Workspace settings
            </h1>
          </div>
        </div>

        {/* Desktop Top Header (≥ md:) */}
        <div className="hidden md:flex md:items-start md:justify-between gap-4 pb-1">
          <div className="space-y-1.5">
            <WorkspaceBreadcrumbs
              items={[
                { label: 'Dashboard', href: '/partner/dashboard' },
                { label: 'Workspace settings' },
              ]}
            />
            <h1 className="text-2xl font-bold tracking-tight text-primary text-balance">
              Workspace settings
            </h1>
            <p className="text-xs text-muted-foreground text-pretty">
              {activeBusiness?.name ? `${activeBusiness.name} · ` : ''}
              Configure your business profile, personal details, and account security.
            </p>
          </div>
        </div>

        {isPermissionsLoading && !myPermissions ? (
          <div
            role="status"
            aria-label="Loading workspace settings"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
          >
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-card border border-gray-200/80 bg-surface"
              />
            ))}
          </div>
        ) : (
          <HubRenderer blocks={resolvedHubBlocks} />
        )}
      </div>
    );
  }

  const activeTabDef = tabs.find((tab) => tab.id === activeMode) ?? tabs[0];
  const isTabRestricted =
    Boolean(activeTabDef?.policy) &&
    !(isPermissionsLoading && !myPermissions) &&
    !isHubEntryPermitted(activeTabDef?.policy, permissionContext);
  const showReadOnlyBadge =
    activeTabDef?.id === 'business' && !isTabRestricted && !canUpdateBusiness;
  const ActivePanel =
    SETTINGS_PANELS[activeTabDef?.id ?? 'business'] ?? BusinessProfileSettingsCard;

  return (
    <div className="space-y-6">
      {/* 1. Mobile Top Header (< md:) */}
      <div className="flex md:hidden items-center justify-between gap-2 pb-1">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href="/partner/settings"
            aria-label="Back to workspace settings"
            className="inline-flex size-11 -ml-2 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors duration-150"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-primary text-balance">
            {activeTabDef?.label ?? 'Workspace settings'}
          </h1>
        </div>
        {showReadOnlyBadge ? <Badge variant="secondary">Read-only access</Badge> : null}
      </div>

      {/* 2. Desktop Top Header (≥ md:) */}
      <div className="hidden md:flex md:items-start md:justify-between gap-4 pb-2">
        <div className="space-y-1.5">
          <WorkspaceBreadcrumbs
            items={[
              { label: 'Dashboard', href: '/partner/dashboard' },
              { label: 'Workspace settings', href: '/partner/settings' },
              { label: activeTabDef?.label ?? 'Settings' },
            ]}
          />
          <h1 className="text-2xl font-bold tracking-tight text-primary text-balance">
            {activeTabDef?.label ?? 'Workspace settings'}
          </h1>
          <p className="text-xs text-muted-foreground text-pretty">
            {activeTabDef?.description ??
              'Configure your business profile, personal details, and account security.'}
          </p>
        </div>
        {showReadOnlyBadge ? <Badge variant="secondary">Read-only access</Badge> : null}
      </div>

      {/* 3. Mobile & Tablet (< lg:) Horizontal Pills Rail */}
      <WorkspaceMobileTabRail
        items={mobileTabItems}
        activeId={activeMode}
        ariaLabel="Settings sections"
      />

      {/* 4. Desktop (≥ lg:) 2-Column Layout with Quick-Switch Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <WorkspaceSidebarNav
          sections={sidebarSections}
          activeId={activeMode}
          ariaLabel="Workspace settings navigation"
        />

        {/* Right Active Tab Content */}
        <div className={WORKSPACE_CONTENT_MAIN_CLASS}>
          {isTabRestricted ? (
            <div className="rounded-card border border-border bg-surface p-6 space-y-4 shadow-sm max-w-xl">
              <div className="flex items-start gap-3">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-input border border-border bg-surface-faded text-primary"
                  aria-hidden="true"
                >
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-primary">Restricted setting</h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    You do not have permission to view this workspace configuration section. You can
                    still manage your personal profile and account security below.
                  </p>
                </div>
              </div>
              <Button asChild size="sm" className="rounded-btn h-9 px-4 text-xs font-semibold">
                <Link href="/partner/settings?tab=personal">Open personal profile</Link>
              </Button>
            </div>
          ) : (
            <ActivePanel isReadOnly={!canUpdateBusiness} />
          )}
        </div>
      </div>
    </div>
  );
}
