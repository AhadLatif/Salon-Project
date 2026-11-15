import { z } from 'zod';
import type { Permission, PermissionsByModule } from './types';

export const roleFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Role name is required')
    .max(100, 'Role name cannot exceed 100 characters'),
  description: z.string().trim().max(500, 'Description cannot exceed 500 characters').optional(),
  permissions: z.array(z.string()),
});

export type RoleFormValues = z.infer<typeof roleFormSchema>;

export type RoleEditorTab = 'general' | 'permissions';

export const FIELD_TO_TAB: Record<string, RoleEditorTab> = {
  name: 'general',
  description: 'general',
  permissions: 'permissions',
};

export const DEFAULT_ROLE_VALUES: RoleFormValues = {
  name: '',
  description: '',
  permissions: [],
};

const MODULE_ORDER = [
  'Calendar',
  'Clients',
  'Services',
  'Team',
  'Sales',
  'Reports',
  'Business',
  'Settings',
];

/**
 * Groups a flat array of permissions by their module category, with curated display ordering.
 */
export function groupPermissionsByModule(permissions: Permission[]): PermissionsByModule[] {
  const map = new Map<string, Permission[]>();

  for (const perm of permissions) {
    const mod = perm.module || 'General';
    const list = map.get(mod) ?? [];
    list.push(perm);
    map.set(mod, list);
  }

  const result: PermissionsByModule[] = [];

  // Add recognized modules in priority order
  for (const mod of MODULE_ORDER) {
    const list = map.get(mod);
    if (list && list.length > 0) {
      result.push({ module: mod, permissions: list });
      map.delete(mod);
    }
  }

  // Add any remaining modules alphabetically
  const remaining = Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  for (const [module, perms] of remaining) {
    result.push({ module, permissions: perms });
  }

  return result;
}
