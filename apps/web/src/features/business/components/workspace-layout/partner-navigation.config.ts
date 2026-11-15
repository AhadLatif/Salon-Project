import {
  CalendarDays,
  LayoutDashboard,
  Scissors,
  Settings,
  Shield,
  Store,
  Tag,
  UserCheck,
  Users,
} from 'lucide-react';
import type { ComponentType } from 'react';

export interface NavItem {
  id?: string;
  label: string;
  name: string;
  href: string;
  icon?: ComponentType<{ className?: string }>;
  badge?: string;
  soon?: boolean;
  comingSoon?: boolean;
  requiredPermission?: string | readonly string[];
}

export interface NavGroup {
  title?: string;
  requiredPermission?: string | readonly string[];
  items: NavItem[];
}

export interface SubSectionConfig {
  title: string;
  items: NavItem[];
  groups?: NavGroup[];
}

export interface NavSection {
  id: string;
  label: string;
  name: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
  groups: NavGroup[];
  hasSubSection: boolean;
  subSection?: SubSectionConfig;
  requiredPermission?: string | readonly string[];
}

// Backwards compatibility types
export type SubNavigationItem = NavItem;
export type SubSectionGroup = NavGroup;
export type PartnerNavigationItem = NavSection;

function createSubSection(label: string, groups: NavGroup[]): SubSectionConfig {
  return {
    title: label,
    items: groups[0]?.items ?? [],
    groups: groups.slice(1).map((g) => ({ title: g.title ?? '', items: g.items })),
  };
}

const RAW_SECTIONS: Array<Omit<NavSection, 'subSection'>> = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    name: 'Dashboard',
    href: '/partner/dashboard',
    icon: LayoutDashboard,
    hasSubSection: false,
    requiredPermission: 'business.read',
    groups: [
      {
        items: [
          {
            id: 'dashboard-overview',
            label: 'Overview',
            name: 'Overview',
            href: '/partner/dashboard',
            icon: LayoutDashboard,
            requiredPermission: 'business.read',
          },
        ],
      },
    ],
  },
  {
    id: 'calendar',
    label: 'Calendar',
    name: 'Calendar',
    href: '/partner/calendar',
    icon: CalendarDays,
    hasSubSection: false,
    requiredPermission: 'appointment.read',
    groups: [
      {
        items: [
          {
            id: 'calendar-view',
            label: 'Appointments',
            name: 'Appointments',
            href: '/partner/calendar',
            icon: CalendarDays,
            requiredPermission: 'appointment.read',
          },
        ],
      },
    ],
  },
  {
    id: 'catalog',
    label: 'Catalog',
    name: 'Catalog',
    href: '/partner/services',
    icon: Tag,
    hasSubSection: true,
    requiredPermission: 'service.read',
    groups: [
      {
        items: [
          {
            id: 'service-menu',
            label: 'Service menu',
            name: 'Service menu',
            href: '/partner/services',
            icon: Scissors,
            requiredPermission: 'service.read',
          },
        ],
      },
    ],
  },
  {
    id: 'customers',
    label: 'Clients',
    name: 'Customers',
    href: '/partner/customers',
    icon: Users,
    hasSubSection: true,
    requiredPermission: 'customer.read',
    groups: [
      {
        items: [
          {
            id: 'all-clients',
            label: 'All clients',
            name: 'All clients',
            href: '/partner/customers',
            icon: Users,
            requiredPermission: 'customer.read',
          },
        ],
      },
    ],
  },
  {
    id: 'team',
    label: 'Team',
    name: 'Team',
    href: '/partner/team',
    icon: UserCheck,
    hasSubSection: true,
    requiredPermission: ['staff.read', 'business.roles.manage'],
    groups: [
      {
        items: [
          {
            id: 'team-members',
            label: 'Team members',
            name: 'Team members',
            href: '/partner/team',
            icon: UserCheck,
            requiredPermission: 'staff.read',
          },
          {
            id: 'team-roles',
            label: 'Roles & permissions',
            name: 'Roles & permissions',
            href: '/partner/roles',
            icon: Shield,
            requiredPermission: 'business.roles.manage',
          },
        ],
      },
    ],
  },
  {
    id: 'branch',
    label: 'Locations',
    name: 'Locations',
    href: '/partner/branch',
    icon: Store,
    hasSubSection: false,
    requiredPermission: 'branch.read',
    groups: [
      {
        items: [
          {
            id: 'branch-details',
            label: 'All locations',
            name: 'All locations',
            href: '/partner/branch',
            icon: Store,
            requiredPermission: 'branch.read',
          },
        ],
      },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    name: 'Settings',
    href: '/partner/settings',
    icon: Settings,
    hasSubSection: false,
    requiredPermission: ['business.update', 'business.read'],
    groups: [
      {
        items: [
          {
            id: 'workspace-settings',
            label: 'Workspace settings',
            name: 'Workspace settings',
            href: '/partner/settings',
            icon: Settings,
            requiredPermission: ['business.update', 'business.read'],
          },
        ],
      },
    ],
  },
];

export const PARTNER_NAVIGATION: NavSection[] = RAW_SECTIONS.map((section) => ({
  ...section,
  subSection: section.hasSubSection ? createSubSection(section.label, section.groups) : undefined,
}));

/**
 * Dynamically filters navigation sections and sub-items based on active permissions.
 * System owners bypass all permission gates and receive full workspace navigation.
 */
export function filterNavigationForUser(
  sections: NavSection[],
  permissions: Set<string>,
  isOwner: boolean,
): NavSection[] {
  if (isOwner) return sections;

  function hasPerm(required?: string | readonly string[]): boolean {
    if (!required) return true;
    if (Array.isArray(required)) {
      return required.some((code) => permissions.has(code));
    }
    return permissions.has(required as string);
  }

  return sections
    .filter((section) => hasPerm(section.requiredPermission))
    .map((section) => {
      const filteredGroups = section.groups
        .filter((group) => hasPerm(group.requiredPermission))
        .map((group) => ({
          ...group,
          items: group.items.filter((item) => hasPerm(item.requiredPermission)),
        }))
        .filter((group) => group.items.length > 0);

      const hasSubSection = section.hasSubSection && filteredGroups.length > 0;

      const subSection = hasSubSection
        ? {
            title: section.label,
            items: filteredGroups[0]?.items ?? [],
            groups: filteredGroups.slice(1),
          }
        : undefined;

      return {
        ...section,
        groups: filteredGroups,
        hasSubSection,
        subSection,
      };
    })
    .filter((section) => {
      if (section.groups.length === 0) {
        return false;
      }
      if (section.hasSubSection && (!section.subSection || section.subSection.items.length === 0)) {
        return false;
      }
      return true;
    });
}

export function isRouteActive(pathname: string | undefined | null, href: string): boolean {
  if (!pathname) return false;
  if (href === '/partner/dashboard') {
    return pathname === '/partner/dashboard';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function findNavigationItemByPathname(
  pathname: string,
  sections: NavSection[] = PARTNER_NAVIGATION,
): NavSection | undefined {
  return sections.find((item) => isRouteActive(pathname, item.href));
}

export function findNavigationItemById(
  id: string,
  sections: NavSection[] = PARTNER_NAVIGATION,
): NavSection | undefined {
  return sections.find((item) => item.id === id);
}
