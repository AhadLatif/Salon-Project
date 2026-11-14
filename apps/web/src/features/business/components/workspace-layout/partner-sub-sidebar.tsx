'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { SubSectionConfig } from './partner-navigation.config';

interface PartnerSubSidebarProps {
  subSection: SubSectionConfig | null;
  isOpen: boolean;
  onToggle: () => void;
  pathname: string;
}

export function PartnerSubSidebar({
  subSection,
  isOpen,
  onToggle,
  pathname,
}: PartnerSubSidebarProps) {
  // If the active tab or drawer does not have a sub-section configured, do not render
  if (!subSection || subSection.items.length === 0) {
    return null;
  }

  return (
    <div className="relative hidden md:flex h-full shrink-0 z-40">
      {/* Sliding Sub-Sidebar Drawer Panel */}
      <aside
        className={`h-full border-r border-border bg-surface flex flex-col overflow-hidden motion-drawer select-none ${
          isOpen ? 'w-56' : 'w-0 border-r-transparent'
        }`}
      >
        <div
          className={`w-56 flex flex-col h-full shrink-0 motion-drawer-content ${
            isOpen ? 'translate-x-0 opacity-100' : '-translate-x-8 opacity-0 pointer-events-none'
          }`}
          aria-hidden={!isOpen}
        >
          {/* Header with Dynamic Section Title */}
          <div className="flex h-16 items-center border-b border-border px-5 shrink-0">
            <h2 className="text-xs font-bold tracking-tight text-primary uppercase">
              {subSection.title}
            </h2>
          </div>

          {/* Dynamic Sub-Navigation Links */}
          <nav className="flex-1 space-y-4 p-3 overflow-y-auto">
            {/* Primary group items */}
            <div className="space-y-1">
              {subSection.items
                .filter((item) => !item.comingSoon)
                .map((item) => {
                  const isActive =
                    item.href === '/partner/dashboard'
                      ? pathname === '/partner/dashboard'
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      className={`flex items-center gap-2.5 rounded-pill px-3.5 py-2 text-xs font-medium interactive-press-subtle ${
                        isActive
                          ? 'bg-surface-faded text-primary font-semibold'
                          : 'text-gray-600 hover:bg-surface-faded hover:text-primary'
                      }`}
                    >
                      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
                      <span className="truncate">{item.name}</span>
                      {item.badge && (
                        <span className="ml-auto rounded-pill bg-surface px-2 py-0.5 text-2xs font-semibold text-gray-600 border border-border">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
            </div>

            {/* Additional Sub-section Groups */}
            {subSection.groups?.map((group) => {
              const activeGroupItems = group.items.filter((item) => !item.comingSoon);
              if (activeGroupItems.length === 0) return null;

              return (
                <div key={group.title} className="space-y-1 pt-2 border-t border-border/60">
                  <p className="px-3 pb-1 text-3xs font-bold uppercase tracking-wider text-muted-foreground">
                    {group.title}
                  </p>
                  {activeGroupItems.map((item) => {
                    const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    const Icon = item.icon;

                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        className={`flex items-center gap-2.5 rounded-pill px-3.5 py-2 text-xs font-medium interactive-press-subtle ${
                          isActive
                            ? 'bg-surface-faded text-primary font-semibold'
                            : 'text-gray-600 hover:bg-surface-faded hover:text-primary'
                        }`}
                      >
                        {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
                        <span className="truncate">{item.name}</span>
                        {item.badge && (
                          <span className="ml-auto rounded-pill bg-surface px-2 py-0.5 text-2xs font-semibold text-gray-600 border border-border">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Distinct Vertical Line with Centered Chevron Toggle Button */}
      <button
        type="button"
        onClick={onToggle}
        title={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
        aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
        className="absolute -right-3.5 top-5 z-50 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-primary shadow-sm hover:bg-surface-faded interactive-press-icon"
      >
        <ChevronRight
          className={`h-3.5 w-3.5 text-primary transition-transform duration-260 ease-out ${
            isOpen ? 'rotate-180' : 'rotate-0'
          }`}
        />
      </button>
    </div>
  );
}
