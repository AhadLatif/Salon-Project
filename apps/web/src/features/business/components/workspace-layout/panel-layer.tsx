'use client';

import {
  type AnimationEvent,
  type ComponentType,
  isValidElement,
  memo,
  type ReactNode,
} from 'react';
import { isRouteActive, type NavSection } from './partner-navigation.config';
import type { SidebarProps } from './sidebar';

const Chevron = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    <path
      d="M10 3 5 8l5 5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

function renderItemIcon(icon: ComponentType<{ className?: string }> | ReactNode) {
  if (!icon) return null;
  if (isValidElement(icon)) return icon;
  const IconComp = icon as ComponentType<{ className?: string }>;
  return <IconComp className="h-3.5 w-3.5 shrink-0" />;
}

export type PanelLayerProps = {
  section: NavSection;
  incoming?: boolean;
  previous?: boolean;
  collapsed: boolean;
  activeHref?: string;
  renderLink: NonNullable<SidebarProps['renderLink']>;
  onToggle: () => void;
  onAnimEnd?: () => void;
  onComingSoon?: (featureName: string) => void;
};

export const PanelLayer = memo(function PanelLayer({
  section,
  incoming,
  previous,
  collapsed,
  activeHref,
  renderLink,
  onToggle,
  onAnimEnd,
  onComingSoon: _onComingSoon,
}: PanelLayerProps) {
  const handleAnimEnd = (e: AnimationEvent<HTMLDivElement>) => {
    if (incoming && e.animationName === 'sb-slide-in') onAnimEnd?.();
  };

  const isInactive = collapsed || Boolean(previous);

  return (
    <div
      id={previous ? undefined : `sb-panel-${section.id}`}
      className="sb-panel"
      data-incoming={incoming ? 'true' : undefined}
      data-previous={previous ? 'true' : undefined}
      aria-hidden={previous ? true : undefined}
      onAnimationEnd={handleAnimEnd}
    >
      {/* clip = opaque bg + overflow hidden; inner keeps a FIXED width so nothing reflows */}
      <div className="sb-panel-clip">
        <div className="sb-panel-inner" aria-hidden={collapsed ? true : undefined}>
          <div className="sb-panel-header">
            <h2 className="sb-panel-title">{section.label}</h2>
          </div>
          <nav className="sb-panel-nav" aria-label={`${section.label} navigation`}>
            {section.groups.map((group, gi) => (
              <div className="sb-group" key={group.title ?? gi}>
                {gi > 0 && <hr className="sb-divider" />}
                {group.title && <h3 className="sb-group-title">{group.title}</h3>}
                <ul className="sb-list">
                  {group.items
                    .filter((item) => !item.soon && !item.comingSoon)
                    .map((item) => {
                      const active = isRouteActive(activeHref, item.href);
                      const iconElement = renderItemIcon(item.icon);

                      const body = (
                        <>
                          {iconElement && <span className="sb-item-icon">{iconElement}</span>}
                          <span className="sb-item-label">{item.label}</span>
                          {item.badge && <span className="sb-badge">{item.badge}</span>}
                        </>
                      );

                      return (
                        <li key={item.id ?? item.label}>
                          {renderLink({
                            href: item.href,
                            className: 'sb-item',
                            ariaCurrent: active ? 'page' : undefined,
                            tabIndex: isInactive ? -1 : 0,
                            children: body,
                          })}
                        </li>
                      );
                    })}
                </ul>
              </div>
            ))}
          </nav>
        </div>
      </div>

      {/* Only render chevron toggle button if section has sub-sections */}
      {section.hasSubSection && (
        <button
          type="button"
          className="sb-chevron"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          tabIndex={previous ? -1 : 0}
        >
          <Chevron />
        </button>
      )}
    </div>
  );
});
