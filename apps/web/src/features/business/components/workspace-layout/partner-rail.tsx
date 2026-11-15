'use client';

import { LogOut, Store, User } from 'lucide-react';
import Link from 'next/link';
import { PARTNER_NAVIGATION, type PartnerNavigationItem } from './partner-navigation.config';

export { PARTNER_NAVIGATION, type PartnerNavigationItem };

interface PartnerRailProps {
  pathname: string;
  activeDrawerId: string | null;
  sections?: PartnerNavigationItem[];
  userFullName?: string;
  onNavItemClick: (item: PartnerNavigationItem) => void;
  onLogout: () => void | Promise<void>;
  onSwitchToClient: () => void;
}

function RailTooltip({ label }: { label: string }) {
  return (
    <div role="tooltip" className="rail-tooltip group-hover:opacity-100 group-hover:translate-x-1">
      {label}
    </div>
  );
}

export function PartnerRail({
  pathname,
  activeDrawerId,
  sections,
  userFullName,
  onNavItemClick,
  onLogout,
  onSwitchToClient,
}: PartnerRailProps) {
  const initial = userFullName?.charAt(0).toUpperCase() || 'P';
  const navItems = sections ?? PARTNER_NAVIGATION;

  return (
    <aside className="hidden w-16 h-full flex-col border-r border-border bg-surface md:flex items-center py-4 justify-between z-30 shrink-0 select-none">
      <div className="flex flex-col items-center gap-5 w-full">
        {/* Workspace Brand Mark */}
        <div
          className="flex h-10 w-10 items-center justify-center rounded-card border border-border bg-surface-faded text-primary shadow-sm interactive-press-icon"
          title="Salon Workspace"
        >
          <Store className="h-5 w-5 text-primary" />
        </div>

        {/* Navigation Icon List */}
        <nav className="flex flex-col items-center gap-2 w-full px-2">
          {navItems.map((item) => {
            const hasSubSection = Boolean(item.subSection);
            const isRouteActive =
              item.href === '/partner/dashboard'
                ? pathname === '/partner/dashboard'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const isDrawerActive = activeDrawerId === item.id;

            return (
              <div key={item.id} className="group relative flex items-center justify-center w-full">
                {hasSubSection ? (
                  <button
                    type="button"
                    onClick={() => onNavItemClick(item)}
                    className={`flex h-10 w-10 items-center justify-center rounded-pill interactive-press-icon ${
                      isRouteActive
                        ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                        : isDrawerActive
                          ? 'bg-surface-faded text-primary font-semibold'
                          : 'text-gray-500 hover:bg-surface-faded hover:text-primary'
                    }`}
                    aria-label={item.name}
                  >
                    <item.icon className="h-4 w-4" />
                  </button>
                ) : (
                  <Link
                    href={item.href}
                    onClick={() => onNavItemClick(item)}
                    className={`flex h-10 w-10 items-center justify-center rounded-pill interactive-press-icon ${
                      isRouteActive
                        ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                        : 'text-gray-500 hover:bg-surface-faded hover:text-primary'
                    }`}
                    aria-label={item.name}
                  >
                    <item.icon className="h-4 w-4" />
                  </Link>
                )}

                <RailTooltip label={item.name} />
              </div>
            );
          })}
        </nav>
      </div>

      {/* Bottom Rail Actions */}
      <div className="flex flex-col items-center gap-2 w-full px-2">
        {/* Switch to Client View */}
        <div className="group relative flex items-center justify-center w-full">
          <button
            type="button"
            onClick={onSwitchToClient}
            className="flex h-10 w-10 items-center justify-center rounded-pill text-gray-500 hover:bg-surface-faded hover:text-primary interactive-press-icon"
            aria-label="Switch to Client view"
          >
            <User className="h-4 w-4" />
          </button>
          <RailTooltip label="Switch to Client view" />
        </div>

        {/* User Avatar with Tooltip */}
        <div className="group relative flex items-center justify-center w-full">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-faded border border-border text-xs font-semibold text-primary cursor-default hover:border-gray-400 transition-colors duration-150 ease-out">
            {initial}
          </div>
          <RailTooltip label={userFullName || 'Partner account'} />
        </div>

        {/* Sign Out Button */}
        <div className="group relative flex items-center justify-center w-full">
          <button
            type="button"
            onClick={onLogout}
            className="flex h-10 w-10 items-center justify-center rounded-pill text-gray-500 hover:bg-surface-faded hover:text-danger interactive-press-icon"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
          <RailTooltip label="Sign out" />
        </div>
      </div>
    </aside>
  );
}
