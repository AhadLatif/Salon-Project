import type { Permission, Role } from './types';

export interface FreshaAreaDefinition {
  id: string;
  name: string;
  description: string;
  modulePrefixes: string[];
}

/**
 * Fresha's 10 canonical workspace permission areas.
 */
export const FRESHA_AREAS: FreshaAreaDefinition[] = [
  {
    id: 'calendar',
    name: 'Calendar',
    description: 'Controls access to appointments, calendar scheduling, and blocked time.',
    modulePrefixes: ['appointment.', 'schedule.'],
  },
  {
    id: 'sales',
    name: 'Sales',
    description: 'Permissions for processing sales, cash capture, and issuing refunds.',
    modulePrefixes: ['payment.'],
  },
  {
    id: 'clients',
    name: 'Clients',
    description: 'Controls whether a team member can view client details, contact info, and notes.',
    modulePrefixes: ['customer.'],
  },
  {
    id: 'reports',
    name: 'Reports',
    description:
      'Determines whether a team member can view performance metrics and analytical reports.',
    modulePrefixes: ['report.', 'analytics.'],
  },
  {
    id: 'team',
    name: 'Team',
    description: 'Manages access to staff members, shift schedules, and team allocations.',
    modulePrefixes: ['staff.'],
  },
  {
    id: 'catalog',
    name: 'Catalog',
    description:
      'Controls whether a team member can view or manage services, packages, and pricing.',
    modulePrefixes: ['service.'],
  },
  {
    id: 'online_profile',
    name: 'Online profile',
    description: 'Allows a team member to manage the business online booking profile.',
    modulePrefixes: ['business.profile', 'marketplace.'],
  },
  {
    id: 'marketing',
    name: 'Marketing',
    description: 'Controls access to marketing campaigns, client promotions, and announcements.',
    modulePrefixes: ['marketing.'],
  },
  {
    id: 'payments_and_wallet',
    name: 'Payments and wallet',
    description: 'Manages payment settings, payout accounts, and financial transactions.',
    modulePrefixes: ['payment.payout', 'payment.settings'],
  },
  {
    id: 'workspace',
    name: 'Workspace',
    description: 'Controls access to workspace settings, location details, and branch management.',
    modulePrefixes: ['branch.', 'business.', 'rbac.'],
  },
];

/**
 * Determines which Fresha area a specific permission belongs to.
 */
export function getAreaForPermission(permissionCode: string): string {
  const lower = permissionCode.toLowerCase();
  for (const area of FRESHA_AREAS) {
    if (area.modulePrefixes.some((p) => lower.startsWith(p))) {
      return area.id;
    }
  }
  return 'workspace';
}

/**
 * Generates an official Fresha-style access summary sentence for a role.
 * e.g., "Full access to calendar, clients, and catalog. Partial access to sales and workspace."
 */
export function generateRoleAccessSummary(role: Role, catalog: Permission[]): string {
  if (role.isSystem && role.name.toLowerCase() === 'owner') {
    return 'Full access to all areas, financial settings, and workspace configuration.';
  }

  if (catalog.length === 0) {
    return role.description || 'Access to workspace areas based on configured permissions.';
  }

  const rolePermSet = new Set(role.permissions);

  // Group catalog permissions by Fresha area
  const areaPermissions = new Map<string, Permission[]>();
  for (const p of catalog) {
    const areaId = getAreaForPermission(p.code);
    const existing = areaPermissions.get(areaId) ?? [];
    existing.push(p);
    areaPermissions.set(areaId, existing);
  }

  const fullAreas: string[] = [];
  const partialAreas: string[] = [];

  for (const area of FRESHA_AREAS) {
    const perms = areaPermissions.get(area.id) ?? [];
    if (perms.length === 0) continue;

    const grantedCount = perms.filter((p) => rolePermSet.has(p.code)).length;
    if (grantedCount === perms.length) {
      fullAreas.push(area.name.toLowerCase());
    } else if (grantedCount > 0) {
      partialAreas.push(area.name.toLowerCase());
    }
  }

  if (fullAreas.length === 0 && partialAreas.length === 0) {
    return 'No access granted to workspace areas.';
  }

  const parts: string[] = [];
  if (fullAreas.length > 0) {
    parts.push(`Full access to ${joinWithAnd(fullAreas)}.`);
  }
  if (partialAreas.length > 0) {
    parts.push(`Partial access to ${joinWithAnd(partialAreas)}.`);
  }

  return parts.join(' ');
}

function joinWithAnd(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}
