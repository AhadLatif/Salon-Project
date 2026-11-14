import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PartnerMobileBottomBar } from '../partner-mobile-bottom-bar';
import { isRouteActive, PARTNER_NAVIGATION } from '../partner-navigation.config';
import { Sidebar } from '../sidebar';

let mockPathname = '/partner/calendar';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

vi.mock('@/features/rbac', () => ({
  useCapability: () => ({ allowed: true }),
}));

describe('Workspace Navigation Semantics & Active Route Matching (FE-23)', () => {
  afterEach(() => {
    mockPathname = '/partner/calendar';
  });

  it('isRouteActive matches exact dashboard and nested sub-routes accurately', () => {
    expect(isRouteActive('/partner/dashboard', '/partner/dashboard')).toBe(true);
    expect(isRouteActive('/partner/dashboard/extra', '/partner/dashboard')).toBe(false);
    expect(isRouteActive('/partner/services', '/partner/services')).toBe(true);
    expect(isRouteActive('/partner/services/srv-1', '/partner/services')).toBe(true);
    expect(isRouteActive('/partner/calendar', '/partner/services')).toBe(false);
  });

  it('Sidebar renders standalone rail items as links with aria-current="page" and disclosure items as buttons with aria-expanded and aria-controls', () => {
    const html = renderToStaticMarkup(
      <Sidebar
        sections={PARTNER_NAVIGATION}
        activeSectionId="calendar"
        activeHref="/partner/calendar"
      />,
    );

    // Standalone sections (Dashboard, Calendar, Locations, Settings) render as <a href="..."> links with aria-current="page" on active
    expect(html).toContain('href="/partner/calendar"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('aria-label="Calendar"');
    expect(html).toContain('href="/partner/dashboard"');
    expect(html).toContain('href="/partner/branch"');
    expect(html).toContain('href="/partner/settings"');

    // Disclosure sections (Catalog, Clients/customers, Team) render as <button> with aria-expanded and aria-controls
    expect(html).toContain('aria-controls="sb-panel-catalog"');
    expect(html).toContain('aria-controls="sb-panel-customers"');
    expect(html).toContain('aria-controls="sb-panel-team"');
    expect(html).toContain('aria-expanded="false"');
  });

  it('Sidebar panel exposes matching id="sb-panel-<section>" and aria-expanded="true" when a disclosure section is active', () => {
    const html = renderToStaticMarkup(
      <Sidebar
        sections={PARTNER_NAVIGATION}
        activeSectionId="catalog"
        activeHref="/partner/services"
      />,
    );

    expect(html).toContain('id="sb-panel-catalog"');
    expect(html).toContain('aria-controls="sb-panel-catalog"');
    expect(html).toContain('aria-expanded="true"');
  });

  it('PartnerMobileBottomBar sets aria-current="page" on active Clients and Menu route links', () => {
    mockPathname = '/partner/customers/cust-123';
    const clientsHtml = renderToStaticMarkup(<PartnerMobileBottomBar />);

    // Clients link is active and carries aria-current="page"
    expect(clientsHtml).toMatch(
      /aria-label="Clients"[^>]*aria-current="page"[^>]*href="\/partner\/customers"/,
    );

    mockPathname = '/partner/menu';
    const menuHtml = renderToStaticMarkup(<PartnerMobileBottomBar />);

    // Menu links to /partner/menu and carries aria-current="page" when active
    expect(menuHtml).toMatch(
      /aria-label="More options menu"[^>]*aria-current="page"[^>]*href="\/partner\/menu"/,
    );
  });
});
