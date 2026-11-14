import { type CapabilityPolicy, type EvaluatorContext, evaluateCapability } from '@/features/rbac';
import { isRouteActive, type NavSection } from '../workspace-layout/partner-navigation.config';
import type {
  HubBlock,
  HubItem,
  HubResolveContext,
  ResolvedHubBlock,
  ResolvedHubItem,
} from './hub.types';

/**
 * Converts legacy navigation permission specs (`string | readonly string[]`) into a strict CapabilityPolicy.
 */
export function toCapabilityPolicy(
  requiredPermission?: string | readonly string[],
): CapabilityPolicy | undefined {
  if (!requiredPermission) return undefined;
  if (typeof requiredPermission === 'string') return requiredPermission;
  return { anyOf: requiredPermission };
}

/**
 * Evaluates whether a hub item or block is permitted under the active tenant RBAC context.
 */
export function isHubEntryPermitted(
  policy: CapabilityPolicy | undefined,
  permissionContext: EvaluatorContext | null,
): boolean {
  if (!policy) return true;
  if (!permissionContext) return false;
  return evaluateCapability(policy, permissionContext).allowed;
}

function resolveDynamicText(
  value: string | ((ctx: HubResolveContext) => string | null | undefined) | undefined,
  ctx: HubResolveContext,
): string | undefined {
  const resolved = typeof value === 'function' ? value(ctx) : value;
  const trimmed = resolved?.trim();
  return trimmed ? trimmed : undefined;
}

function isHubItemActive(item: HubItem, ctx: HubResolveContext): boolean {
  if (item.target.type === 'tab') {
    return ctx.activeTab === item.target.tabId;
  }
  if (item.target.type === 'route') {
    return isRouteActive(ctx.pathname, item.target.href);
  }
  return false;
}

function resolveItem(item: HubItem, ctx: HubResolveContext): ResolvedHubItem | null {
  if (item.when && !item.when(ctx)) return null;
  if (!isHubEntryPermitted(item.policy, ctx.permissionContext)) return null;

  return {
    id: item.id,
    label: item.label,
    icon: item.icon,
    target: item.target,
    subtitle: resolveDynamicText(item.subtitle, ctx),
    badge: resolveDynamicText(item.badge, ctx),
    tone: item.tone ?? 'default',
    isActive: isHubItemActive(item, ctx),
  };
}

/**
 * Resolves declarative hub blocks against workspace state, permissions, and current route/tab.
 */
export function resolveHubBlocks(
  blocks: readonly HubBlock[],
  ctx: HubResolveContext,
): ResolvedHubBlock[] {
  const resolved: ResolvedHubBlock[] = [];

  for (const block of blocks) {
    if (block.when && !block.when(ctx)) continue;
    if (!isHubEntryPermitted(block.policy, ctx.permissionContext)) continue;

    const items: ResolvedHubItem[] = [];
    for (const item of block.items) {
      const resolvedItem = resolveItem(item, ctx);
      if (resolvedItem) {
        items.push(resolvedItem);
      }
    }

    if (items.length === 0) continue;

    resolved.push({
      id: block.id,
      kind: block.kind,
      title: block.title,
      items,
    });
  }

  return resolved;
}

export interface NavigationTileOverride {
  label?: string;
  expandSubItems?: boolean;
}

/**
 * Derives grid tiles dynamically from PARTNER_NAVIGATION so new modules automatically surface
 * while keeping concise tile labels and permissions synchronized.
 */
export function buildTilesFromNavigation(
  sections: readonly NavSection[],
  overrides: Readonly<Record<string, NavigationTileOverride>> = {},
): HubItem[] {
  const tiles: HubItem[] = [];
  const seenHrefs = new Set<string>();

  for (const section of sections) {
    const config = overrides[section.id];

    if (config?.expandSubItems) {
      const subItems = section.groups.flatMap((group) => group.items);
      for (const item of subItems) {
        if (item.soon || item.comingSoon || seenHrefs.has(item.href)) continue;
        seenHrefs.add(item.href);
        tiles.push({
          id: item.id || `${section.id}-${item.href}`,
          label: item.label || item.name,
          icon: item.icon || section.icon,
          target: { type: 'route', href: item.href },
          policy: toCapabilityPolicy(item.requiredPermission ?? section.requiredPermission),
        });
      }
      continue;
    }

    if (seenHrefs.has(section.href)) continue;
    seenHrefs.add(section.href);
    tiles.push({
      id: section.id,
      label: config?.label ?? section.label,
      icon: section.icon,
      target: { type: 'route', href: section.href },
      policy: toCapabilityPolicy(section.requiredPermission),
    });
  }

  return tiles;
}
