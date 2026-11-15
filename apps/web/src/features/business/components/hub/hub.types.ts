import type { ComponentType } from 'react';
import type { Branch } from '@/features/branches/types';
import type { CapabilityPolicy, EvaluatorContext } from '@/features/rbac';
import type { BusinessSummary } from '../../api';

export interface HubUserSummary {
  id?: string;
  fullName?: string | null;
  email?: string | null;
}

/**
 * Runtime workspace and permission snapshot passed to dynamic hub resolvers.
 */
export interface HubResolveContext {
  activeBusiness: BusinessSummary | null;
  businesses: readonly BusinessSummary[];
  activeBranch: Branch | null;
  branches: readonly Branch[];
  user: HubUserSummary | null;
  permissionContext: EvaluatorContext | null;
  pathname?: string | null;
  activeTab?: string | null;
}

export type HubTarget =
  | { type: 'route'; href: string }
  | { type: 'tab'; tabId: string; href: string }
  | { type: 'action'; actionId: string };

export interface HubItem {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  target: HubTarget;
  subtitle?: string | ((ctx: HubResolveContext) => string | null | undefined);
  badge?: string | ((ctx: HubResolveContext) => string | null | undefined);
  tone?: 'default' | 'danger';
  policy?: CapabilityPolicy;
  when?: (ctx: HubResolveContext) => boolean;
}

export interface HubBlock {
  id: string;
  kind: 'tiles' | 'featured' | 'group';
  title?: string;
  items: readonly HubItem[];
  policy?: CapabilityPolicy;
  when?: (ctx: HubResolveContext) => boolean;
}

export interface ResolvedHubItem {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  target: HubTarget;
  subtitle?: string;
  badge?: string;
  tone: 'default' | 'danger';
  isActive: boolean;
}

export interface ResolvedHubBlock {
  id: string;
  kind: HubBlock['kind'];
  title?: string;
  items: readonly ResolvedHubItem[];
}
