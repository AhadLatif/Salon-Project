import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { resolveHubBlocks } from '../../hub';
import { buildPartnerMenuBlocks } from '../partner-menu.config';
import { PartnerMenuView } from '../partner-menu-view';
import { NEW_BUSINESS_ONBOARDING_HREF } from '../partner-workspace-switchers';

vi.mock('next/navigation', () => ({
  usePathname: () => '/partner/menu',
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  }),
}));

vi.mock('@/features/auth/session', () => ({
  useSession: () => ({
    partnerSession: {
      user: {
        id: 'user-1',
        fullName: 'Elena Vance',
        email: 'elena@salon.test',
      },
      status: 'authenticated',
    },
    logout: vi.fn(),
  }),
}));

vi.mock('@/features/business/context', () => ({
  useActiveBusiness: () => ({
    activeBusiness: {
      id: 'biz-1',
      name: 'Atelier Vance',
      slug: 'atelier-vance',
      status: 'active',
    },
    businesses: [{ id: 'biz-1', name: 'Atelier Vance' }],
    setActiveBusiness: vi.fn(),
    activeBranch: {
      id: 'branch-1',
      name: 'Soho Flagship',
      city: 'New York',
      timezone: 'America/New_York',
      currency: 'USD',
    },
    branches: [{ id: 'branch-1', name: 'Soho Flagship', city: 'New York' }],
    setActiveBranch: vi.fn(),
  }),
}));

vi.mock('@/features/rbac', async () => {
  const actual = await vi.importActual<typeof import('@/features/rbac')>('@/features/rbac');
  return {
    ...actual,
    useMyPermissions: () => ({
      data: {
        isOwner: true,
        permissions: [],
      },
      isLoading: false,
      isError: false,
    }),
  };
});

describe('PartnerMenuView (/partner/menu)', () => {
  it('renders clean non-repetitive 2-column mobile grid, canonical top switchers, and account menu trigger', () => {
    const html = renderToStaticMarkup(<PartnerMenuView />);

    expect(html).toContain('Atelier Vance');
    expect(html).toContain('Soho Flagship');
    expect(html).toContain('aria-label="Switch business workspace"');
    expect(html).toContain('aria-label="Switch active branch location"');
    expect(html).toContain('aria-label="User account menu"');

    // Dynamic 2-col mobile -> 3-col tablet -> 4-col desktop grid
    expect(html).toContain('grid-cols-2 sm:grid-cols-3 lg:grid-cols-4');

    // Single canonical set of workspace module destinations
    expect(html).toContain('href="/partner/dashboard"');
    expect(html).toContain('href="/partner/calendar"');
    expect(html).toContain('href="/partner/services"');
    expect(html).toContain('href="/partner/customers"');
    expect(html).toContain('href="/partner/team"');
    expect(html).toContain('href="/partner/roles"');
    expect(html).toContain('href="/partner/branch"');
    expect(html).toContain('href="/partner/settings"');

    // Zero repeated featured banners, duplicate account/location lists, or coming-soon items
    expect(html).not.toContain('Workspace &amp; locations');
    expect(html).not.toContain('Account &amp; access');
    expect(html).not.toContain('Coming soon');
  });

  it('uses ?mode=new for Add new business onboarding so existing business owners are not redirected to dashboard', () => {
    expect(NEW_BUSINESS_ONBOARDING_HREF).toBe('/partner/onboarding?mode=new');

    const resolved = resolveHubBlocks(buildPartnerMenuBlocks(), {
      activeBusiness: { id: 'biz-1', name: 'Atelier Vance' } as never,
      businesses: [{ id: 'biz-1', name: 'Atelier Vance' } as never],
      activeBranch: null,
      branches: [],
      user: { id: 'u1', fullName: 'Elena Vance', email: 'elena@salon.test' },
      permissionContext: { isOwner: true, permissions: [] },
      pathname: '/partner/menu',
      activeTab: null,
    });

    expect(resolved).toHaveLength(1);
    expect(resolved[0]?.kind).toBe('tiles');
    const hrefs = resolved[0]?.items.map((item) =>
      item.target.type === 'route' ? item.target.href : null,
    );
    expect(new Set(hrefs).size).toBe(hrefs?.length);
  });
});
