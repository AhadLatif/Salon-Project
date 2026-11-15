import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { WorkspaceBreadcrumbs } from '../workspace-breadcrumbs';
import {
  advanceWorkspaceHistory,
  isTrackableWorkspaceRoute,
  WorkspaceBackButton,
} from '../workspace-navigation';

vi.mock('next/navigation', () => ({
  usePathname: () => '/partner/services',
  useRouter: () => ({
    push: vi.fn(),
    back: vi.fn(),
  }),
}));

describe('WorkspaceNavigation history & back routing', () => {
  it('tracks navigation across modules and skips transient form/auth routes without loops', () => {
    // 1. Start on Menu, navigate to Service menu -> previous route is Menu (not Calendar)
    const step1 = advanceWorkspaceHistory([], '/partner/menu');
    expect(step1.nextStack).toEqual(['/partner/menu']);

    const step2 = advanceWorkspaceHistory(step1.nextStack, '/partner/services');
    expect(step2.nextStack).toEqual(['/partner/menu', '/partner/services']);
    expect(step2.nextStack[step2.nextStack.length - 2]).toBe('/partner/menu');

    // 2. Opening a /new creation form must not enter the back stack
    expect(isTrackableWorkspaceRoute('/partner/services/new')).toBe(false);
    expect(isTrackableWorkspaceRoute('/partner/onboarding')).toBe(false);
    expect(isTrackableWorkspaceRoute('/partner/login')).toBe(false);

    const step3 = advanceWorkspaceHistory(step2.nextStack, '/partner/services/new');
    expect(step3.nextStack).toEqual(['/partner/menu', '/partner/services']);

    // 3. Returning back to /partner/menu pops /partner/services cleanly
    const stepBack = advanceWorkspaceHistory(step3.nextStack, '/partner/menu', '/partner/menu');
    expect(stepBack.consumedPopTarget).toBe(true);
    expect(stepBack.nextStack).toEqual(['/partner/menu']);

    // 4. Consecutive duplicate navigation does not inflate stack
    const duplicate = advanceWorkspaceHistory(stepBack.nextStack, '/partner/menu');
    expect(duplicate.nextStack).toEqual(['/partner/menu']);
  });

  it('renders WorkspaceBackButton with 44px touch target and accessible label', () => {
    const html = renderToStaticMarkup(
      <WorkspaceBackButton fallbackHref="/partner/menu" ariaLabel="Go back" />,
    );
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="Go back"');
    expect(html).toContain('size-11');
  });
});

describe('WorkspaceBreadcrumbs', () => {
  it('renders accessible <nav aria-label="Breadcrumb"> with clickable intermediate links and aria-current="page"', () => {
    const html = renderToStaticMarkup(
      <WorkspaceBreadcrumbs
        items={[
          { label: 'Dashboard', href: '/partner/dashboard' },
          { label: 'Team members', href: '/partner/team' },
          { label: 'Permission roles' },
        ]}
      />,
    );

    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('<ol');
    expect(html).toContain('href="/partner/dashboard"');
    expect(html).toContain('Dashboard');
    expect(html).toContain('href="/partner/team"');
    expect(html).toContain('Team members');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('Permission roles');
    expect(html).not.toContain('href="/partner/roles"');
  });

  it('renders nothing when given an empty breadcrumb trail', () => {
    const html = renderToStaticMarkup(<WorkspaceBreadcrumbs items={[]} />);
    expect(html).toBe('');
  });
});
