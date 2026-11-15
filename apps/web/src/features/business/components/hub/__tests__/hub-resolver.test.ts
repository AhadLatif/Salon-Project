import { Sparkles } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { buildPartnerSettingsBlocks, resolveSettingsViewMode } from '../../settings';
import { buildPartnerMenuBlocks } from '../../workspace-layout/partner-menu.config';
import { PARTNER_NAVIGATION } from '../../workspace-layout/partner-navigation.config';
import { type HubBlock, type HubResolveContext, resolveHubBlocks } from '../index';

function createContext(overrides: Partial<HubResolveContext> = {}): HubResolveContext {
  return {
    activeBusiness: {
      id: 'biz-1',
      name: 'Atelier Vance',
      slug: 'atelier-vance',
      status: 'active',
    } as never,
    businesses: [{ id: 'biz-1', name: 'Atelier Vance' } as never],
    activeBranch: {
      id: 'branch-1',
      name: 'Soho Flagship',
      timezone: 'America/New_York',
      currency: 'USD',
    } as never,
    branches: [{ id: 'branch-1', name: 'Soho Flagship' } as never],
    user: {
      id: 'user-1',
      fullName: 'Elena Vance',
      email: 'elena@salon.test',
    },
    permissionContext: {
      isOwner: true,
      permissions: [],
    },
    pathname: '/partner/menu',
    activeTab: null,
    ...overrides,
  };
}

describe('Declarative Hub Resolver (Menu & Settings Config)', () => {
  it('derives menu tiles dynamically from PARTNER_NAVIGATION without duplication and accepts extensible tiles', () => {
    const blocks = buildPartnerMenuBlocks({
      sections: PARTNER_NAVIGATION,
      extraTiles: [
        {
          id: 'custom-gift-cards',
          label: 'Promotions',
          icon: Sparkles,
          target: { type: 'route', href: '/partner/promotions' },
          policy: 'service.read',
        },
      ],
    });

    const resolved = resolveHubBlocks(blocks, createContext());
    expect(resolved).toHaveLength(1);
    const tileIds = resolved.find((b) => b.id === 'menu-tiles')?.items.map((i) => i.id) ?? [];

    expect(tileIds).toEqual([
      'dashboard',
      'calendar',
      'catalog',
      'customers',
      'team-members',
      'team-roles',
      'branch',
      'settings',
      'custom-gift-cards',
    ]);
  });

  it('prunes unauthorized items cleanly when RBAC context restricts permissions', () => {
    const blocks = buildPartnerMenuBlocks();
    const resolved = resolveHubBlocks(
      blocks,
      createContext({
        permissionContext: {
          isOwner: false,
          permissions: ['appointment.read'],
        },
      }),
    );

    const tileIds = resolved.find((b) => b.id === 'menu-tiles')?.items.map((i) => i.id) ?? [];
    expect(tileIds).toEqual(['calendar']);
  });

  it('builds non-repetitive Settings Hub cards, supports custom blocks, and resolves active tab mode cleanly', () => {
    const customBlock: HubBlock = {
      id: 'custom-extensions',
      kind: 'group',
      title: 'Custom studio tools',
      items: [
        {
          id: 'custom-domain',
          label: 'Custom tool',
          icon: Sparkles,
          target: { type: 'route', href: '/partner/tools' },
        },
      ],
    };

    const blocks = buildPartnerSettingsBlocks({ extraBlocks: [customBlock] });
    const resolved = resolveHubBlocks(
      blocks,
      createContext({ pathname: '/partner/settings', activeTab: 'personal' }),
    );

    const settingsTiles = resolved.find((b) => b.id === 'settings-tiles')?.items ?? [];
    expect(settingsTiles.map((i) => i.id)).toEqual([
      'settings-tile-business',
      'settings-tile-personal',
      'settings-tile-security',
    ]);

    const personalItem = settingsTiles.find((i) => i.id === 'settings-tile-personal');
    expect(personalItem?.isActive).toBe(true);

    const customGroup = resolved.find((b) => b.id === 'custom-extensions');
    expect(customGroup?.items[0]?.label).toBe('Custom tool');

    expect(resolveSettingsViewMode(null)).toBe('hub');
    expect(resolveSettingsViewMode('profile')).toBe('personal');
    expect(resolveSettingsViewMode('personal')).toBe('personal');
    expect(resolveSettingsViewMode('security')).toBe('security');
    expect(resolveSettingsViewMode('business')).toBe('business');
    expect(resolveSettingsViewMode('regional')).toBe('hub');
    expect(resolveSettingsViewMode('unknown-tab')).toBe('hub');
  });
});
