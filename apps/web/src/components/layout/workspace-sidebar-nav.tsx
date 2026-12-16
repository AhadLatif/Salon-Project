'use client';

import { cn } from '@salon/ui';
import Link from 'next/link';
import { type ComponentType, type ReactNode, useEffect, useRef } from 'react';

export const WORKSPACE_SIDEBAR_ASIDE_CLASS =
  'hidden lg:block lg:col-span-4 xl:col-span-3 space-y-5 lg:sticky lg:top-6 lg:self-start';

export const WORKSPACE_CONTENT_MAIN_CLASS = 'lg:col-span-8 xl:col-span-9 min-w-0';

export interface WorkspaceSidebarItem {
  id: string;
  label: string;
  icon?: ComponentType<{ className?: string }>;
  href?: string;
  onClick?: () => void;
  badge?: string | number;
  disabled?: boolean;
  hidden?: boolean;
}

export interface WorkspaceSidebarSection {
  id?: string;
  title?: string;
  items: WorkspaceSidebarItem[];
}

export interface WorkspaceSidebarNavProps {
  sections: WorkspaceSidebarSection[];
  activeId: string;
  ariaLabel?: string;
  className?: string;
  cardFooter?: ReactNode;
  footerSlot?: ReactNode;
}

/**
 * Canonical desktop sidebar navigation card for editors, settings, and workspace modules.
 * Sticky positioning wraps both `<nav>` and `footerSlot` inside `<aside>` so footer cards
 * never overlap navigation, with concentric `rounded-md` items inside a `rounded-card` panel.
 */
export function WorkspaceSidebarNav({
  sections,
  activeId,
  ariaLabel = 'Workspace section navigation',
  className,
  cardFooter,
  footerSlot,
}: WorkspaceSidebarNavProps) {
  const visibleSections = sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => !item.hidden),
    }))
    .filter((section) => section.items.length > 0);

  return (
    <aside className={cn(WORKSPACE_SIDEBAR_ASIDE_CLASS, className)} aria-label={ariaLabel}>
      <nav
        aria-label={ariaLabel}
        data-workspace-section-nav
        className="rounded-card border border-border bg-surface p-4 shadow-sm"
      >
        {visibleSections.map((section, idx) => (
          <div
            key={section.id ?? section.title ?? `section-${idx}`}
            className={cn(idx > 0 && 'mt-4 border-t border-border/60 pt-4')}
          >
            {section.title && (
              <p className="px-2 pb-2 text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                {section.title}
              </p>
            )}
            <div className="space-y-1">
              {section.items.map((item) => {
                const isActive = item.id === activeId;
                const Icon = item.icon;
                const itemClasses = cn(
                  'group flex w-full items-center justify-between gap-2.5 min-h-[42px] rounded-md px-3.5 py-2.5 text-xs transition-colors duration-150 ease-out select-none text-left min-w-0',
                  isActive
                    ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                    : 'font-medium text-gray-600 hover:bg-surface-faded hover:text-primary interactive-press-subtle',
                  item.disabled
                    ? 'opacity-50 cursor-not-allowed pointer-events-none'
                    : 'cursor-pointer',
                );

                const content = (
                  <>
                    <span className="flex items-center gap-2.5 min-w-0">
                      {Icon && (
                        <Icon
                          aria-hidden="true"
                          className={cn(
                            'h-4 w-4 shrink-0 transition-colors',
                            isActive
                              ? 'text-primary-foreground'
                              : 'text-muted-foreground group-hover:text-primary',
                          )}
                        />
                      )}
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge !== null && (
                      <span
                        className={cn(
                          'shrink-0 rounded-pill px-2 py-0.5 text-2xs font-semibold tabular-nums leading-none',
                          isActive
                            ? 'bg-primary-foreground/20 text-primary-foreground'
                            : 'bg-surface-faded border border-border text-muted-foreground',
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                );

                if (item.href && !item.disabled) {
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      className={itemClasses}
                    >
                      {content}
                    </Link>
                  );
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={item.disabled}
                    onClick={item.onClick}
                    aria-current={isActive ? 'page' : undefined}
                    className={itemClasses}
                  >
                    {content}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {cardFooter && <div className="mt-4 border-t border-border/60 pt-3">{cardFooter}</div>}
      </nav>
      {footerSlot}
    </aside>
  );
}

export interface WorkspaceMobileTabRailProps {
  items: WorkspaceSidebarItem[];
  activeId: string;
  ariaLabel?: string;
  className?: string;
  trailingSlot?: ReactNode;
}

/**
 * Standardized mobile and tablet (< lg:) horizontal scrolling pill rail.
 * Keeps the active tab pill scrolled cleanly into view without clipping focus rings.
 */
export function WorkspaceMobileTabRail({
  items,
  activeId,
  ariaLabel = 'Section navigation',
  className,
  trailingSlot,
}: WorkspaceMobileTabRailProps) {
  const railRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<string, HTMLAnchorElement | HTMLButtonElement>>(new Map());
  const visibleItems = items.filter((item) => !item.hidden);

  useEffect(() => {
    const el = itemRefs.current.get(activeId);
    const rail = railRef.current;
    if (!rail || !el || typeof rail.scrollTo !== 'function') return;
    const track = rail.getBoundingClientRect();
    const item = el.getBoundingClientRect();
    rail.scrollTo({
      left: rail.scrollLeft + item.left - track.left - (track.width - item.width) / 2,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  }, [activeId]);

  return (
    <div className={cn('lg:hidden', className)}>
      <nav
        ref={railRef}
        data-workspace-section-nav
        aria-label={ariaLabel}
        className="flex items-center gap-2 overflow-x-auto py-1.5 px-1.5 -mx-1.5 scrollbar-none select-none"
      >
        {visibleItems.map((item) => {
          const isActive = item.id === activeId;
          const Icon = item.icon;
          const pillClasses = cn(
            'inline-flex min-h-11 items-center gap-2 px-3.5 py-2 rounded-pill text-xs whitespace-nowrap shrink-0 select-none transition-colors duration-150',
            isActive
              ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
              : 'font-medium bg-surface border border-border text-gray-600 hover:bg-surface-faded hover:text-primary',
            item.disabled ? 'opacity-50 cursor-not-allowed pointer-events-none' : 'cursor-pointer',
          );

          const pillContent = (
            <>
              {Icon && (
                <Icon
                  aria-hidden="true"
                  className={cn(
                    'h-3.5 w-3.5 shrink-0',
                    isActive ? 'text-primary-foreground' : 'text-muted-foreground',
                  )}
                />
              )}
              <span>{item.label}</span>
              {item.badge !== undefined && item.badge !== null && (
                <span
                  className={cn(
                    'rounded-pill px-1.5 py-0.5 text-2xs font-bold tabular-nums leading-none',
                    isActive
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-surface-faded border border-border text-muted-foreground',
                  )}
                >
                  {item.badge}
                </span>
              )}
            </>
          );

          if (item.href && !item.disabled) {
            return (
              <Link
                key={item.id}
                ref={(node) => {
                  if (node) itemRefs.current.set(item.id, node);
                  else itemRefs.current.delete(item.id);
                }}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={pillClasses}
              >
                {pillContent}
              </Link>
            );
          }

          return (
            <button
              key={item.id}
              ref={(node) => {
                if (node) itemRefs.current.set(item.id, node);
                else itemRefs.current.delete(item.id);
              }}
              type="button"
              disabled={item.disabled}
              onClick={item.onClick}
              aria-current={isActive ? 'page' : undefined}
              className={pillClasses}
            >
              {pillContent}
            </button>
          );
        })}
        {trailingSlot}
      </nav>
    </div>
  );
}
