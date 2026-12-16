'use client';

import { Store } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useMemo } from 'react';
import { WorkspaceNavigationProvider } from '@/components/layout/workspace-navigation';
import { useActiveBusiness } from '@/features/business/context';
import { useMyPermissions } from '@/features/rbac';
import { PartnerMobileBottomBar } from './partner-mobile-bottom-bar';
import {
  filterNavigationForUser,
  findNavigationItemByPathname,
  PARTNER_NAVIGATION,
} from './partner-navigation.config';
import { PartnerTopBar } from './partner-top-bar';
import { Sidebar } from './sidebar';
import s from './workspace-chrome.module.css';
import './workspace-theme.css';

interface PartnerWorkspaceShellProps {
  children: ReactNode;
}

export function PartnerWorkspaceShell({ children }: PartnerWorkspaceShellProps) {
  const { data: myPermissions } = useMyPermissions();
  const { activeBranch } = useActiveBusiness();
  const router = useRouter();
  const pathname = usePathname();

  // Declarative navigation filtering: hides unauthorized workspace sections
  const filteredSections = useMemo(() => {
    if (!myPermissions) {
      return PARTNER_NAVIGATION;
    }
    const permissionSet = new Set(myPermissions.permissions);
    return filterNavigationForUser(PARTNER_NAVIGATION, permissionSet, myPermissions.isOwner);
  }, [myPermissions]);

  // Find the navigation item matching the current URL route to derive activeSectionId
  const routeNavItem = findNavigationItemByPathname(pathname, filteredSections);
  const activeSectionId = routeNavItem?.id;

  return (
    <WorkspaceNavigationProvider>
      <div data-partner-workspace className="flex flex-col h-dvh w-full overflow-hidden bg-gray-50">
        <div className={pathname === '/partner/menu' ? 'hidden md:block shrink-0' : 'shrink-0'}>
          <PartnerTopBar section={routeNavItem?.label} />
        </div>

        <div className="flex flex-1 min-h-0 w-full overflow-hidden">
          {/* 1. Primary Two-Level Sidebar (Desktop: md+) */}
          <Sidebar
            sections={filteredSections}
            activeSectionId={activeSectionId}
            activeHref={pathname}
            onNavigateStandalone={(href) => router.push(href)}
            railTop={
              <div
                className="flex h-10 w-10 items-center justify-center rounded-card border border-border bg-surface-faded text-primary shadow-sm interactive-press-icon"
                data-partner-brand
                title="Salon Workspace"
              >
                <Store className="h-5 w-5 text-primary" />
              </div>
            }
            renderLink={(p) => (
              <Link
                href={p.href}
                className={p.className}
                aria-current={p.ariaCurrent}
                aria-label={p.ariaLabel}
                data-label={p.dataLabel}
                data-route-active={p.dataRouteActive}
                tabIndex={p.tabIndex}
                onClick={p.onClick}
              >
                {p.children}
              </Link>
            )}
          />

          {/* 2. Main Viewport Container (Only this scrolls when page content overflows) */}
          <div className="flex flex-1 flex-col h-full min-w-0 overflow-hidden relative z-0">
            {/* Pinned Viewport Main Content Scrollpane with bottom bar clearance on mobile */}
            {pathname.startsWith('/partner/calendar') ? (
              <main className={`flex flex-1 h-full overflow-hidden flex-col ${s.calendarViewport}`}>
                <div key={pathname} className="flex-1 h-full w-full flex flex-col min-w-0">
                  {children}
                </div>
              </main>
            ) : (
              <main className="flex-1 h-full overflow-y-auto p-4 sm:p-6 md:p-10 pb-24 md:pb-10">
                <div key={pathname} className="mx-auto max-w-6xl animate-step-enter">
                  {children}
                </div>
              </main>
            )}

            {/* 3. Mobile 5-Tab Fixed Bottom Bar (< md:) */}
            <PartnerMobileBottomBar activeBranchId={activeBranch?.id} />
          </div>
        </div>
      </div>
    </WorkspaceNavigationProvider>
  );
}
