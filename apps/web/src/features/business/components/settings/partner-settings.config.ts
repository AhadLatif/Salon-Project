import { Building2, KeyRound, User } from 'lucide-react';
import type { ComponentType } from 'react';
import type { CapabilityPolicy } from '@/features/rbac';
import type { HubBlock, HubItem } from '../hub';

export type SettingsTabId = 'business' | 'personal' | 'security' | (string & {});
export type SettingsViewMode = 'hub' | SettingsTabId;
export type SettingsTabGroup = 'workspace' | 'personal';

export interface SettingsTabDefinition {
  id: SettingsTabId;
  group?: SettingsTabGroup;
  label: string;
  tileLabel?: string;
  description: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
  policy?: CapabilityPolicy;
}

/**
 * Inline tab definitions hosted inside /partner/settings.
 * Keeps workspace business configuration alongside personal account settings without
 * duplicating primary navigation sections (Locations, Roles) that live in the main sidebar/menu.
 */
export const SETTINGS_TABS: readonly SettingsTabDefinition[] = [
  {
    id: 'business',
    group: 'workspace',
    label: 'Business profile',
    description: 'Brand name, contact email, phone, and social links',
    href: '/partner/settings?tab=business',
    icon: Building2,
    policy: { anyOf: ['business.read', 'business.update'] },
  },
  {
    id: 'personal',
    group: 'personal',
    label: 'Personal profile',
    description: 'Your display name, contact phone, and email details',
    href: '/partner/settings?tab=personal',
    icon: User,
  },
  {
    id: 'security',
    group: 'personal',
    label: 'Account security',
    description: 'Password management and active credential protection',
    href: '/partner/settings?tab=security',
    icon: KeyRound,
  },
];

/**
 * Deprecated extension slot kept empty by default so Settings never repeats Locations or Roles.
 */
export const EXTERNAL_WORKSPACE_SETTINGS_ITEMS: readonly HubItem[] = [];

export interface BuildPartnerSettingsBlocksOptions {
  tabs?: readonly SettingsTabDefinition[];
  workspaceItems?: readonly HubItem[];
  extraTiles?: readonly HubItem[];
  extraBlocks?: readonly HubBlock[];
}

/**
 * Composes a clean, non-repetitive Settings Hub for workspace and personal settings.
 */
export function buildPartnerSettingsBlocks(
  options: BuildPartnerSettingsBlocksOptions = {},
): HubBlock[] {
  const {
    tabs = SETTINGS_TABS,
    workspaceItems = EXTERNAL_WORKSPACE_SETTINGS_ITEMS,
    extraTiles = [],
    extraBlocks = [],
  } = options;

  const tileItems: HubItem[] = [
    ...tabs.map((tab) => ({
      id: `settings-tile-${tab.id}`,
      label: tab.label,
      subtitle: tab.description,
      icon: tab.icon,
      target: { type: 'tab' as const, tabId: tab.id, href: tab.href },
      policy: tab.policy,
    })),
    ...workspaceItems,
    ...extraTiles,
  ];

  return [
    {
      id: 'settings-tiles',
      kind: 'tiles',
      items: tileItems,
    },
    ...extraBlocks,
  ];
}

export const DEFAULT_PARTNER_SETTINGS_BLOCKS = buildPartnerSettingsBlocks();

/**
 * Resolves the active settings view mode from URL search params or explicit test overrides.
 */
export function resolveSettingsViewMode(
  tabParam: string | null | undefined,
  tabs: readonly SettingsTabDefinition[] = SETTINGS_TABS,
): SettingsViewMode {
  if (!tabParam || tabParam === 'hub') return 'hub';
  if (tabParam === 'profile') return 'personal';
  const matched = tabs.find((tab) => tab.id === tabParam);
  return matched ? matched.id : 'hub';
}
