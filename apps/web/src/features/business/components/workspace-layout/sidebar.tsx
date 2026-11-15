'use client';

import {
  type ComponentType,
  isValidElement,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { NavGroup, NavItem, NavSection } from './partner-navigation.config';

export type { NavGroup, NavItem, NavSection };

export type LinkRenderProps = {
  href: string;
  className?: string;
  ariaCurrent?: 'page';
  ariaLabel?: string;
  dataLabel?: string;
  dataRouteActive?: 'true';
  tabIndex?: number;
  onClick?: () => void;
  children: ReactNode;
};

export type SidebarProps = {
  sections: NavSection[];
  /** Section that owns the current route (derived from pathname). */
  activeSectionId?: string;
  /** Current pathname, used to highlight the active panel item. */
  activeHref?: string;
  railTop?: ReactNode; // brand mark
  railBottom?: ReactNode; // avatar / switch / logout
  renderLink?: (p: LinkRenderProps) => ReactNode;
  defaultCollapsed?: boolean;
  onComingSoon?: (featureName: string) => void;
  onNavigateStandalone?: (href: string) => void;
};

const defaultRenderLink = ({
  href,
  className,
  ariaCurrent,
  ariaLabel,
  dataLabel,
  dataRouteActive,
  tabIndex,
  onClick,
  children,
}: LinkRenderProps) => (
  <a
    href={href}
    className={className}
    aria-current={ariaCurrent}
    aria-label={ariaLabel}
    data-label={dataLabel}
    data-route-active={dataRouteActive}
    tabIndex={tabIndex}
    onClick={onClick}
  >
    {children}
  </a>
);

function renderRailIcon(icon: ComponentType<{ className?: string }> | ReactNode) {
  if (!icon) return null;
  if (isValidElement(icon)) return icon;
  const IconComp = icon as ComponentType<{ className?: string }>;
  return <IconComp className="h-4 w-4 shrink-0" />;
}

import { PanelLayer } from './panel-layer';

/* ---------- Sidebar ---------- */

export function Sidebar({
  sections,
  activeSectionId,
  activeHref,
  railTop,
  railBottom,
  renderLink = defaultRenderLink,
  defaultCollapsed,
  onComingSoon,
  onNavigateStandalone,
}: SidebarProps) {
  // Find current route's section to determine default collapse state and mode
  const routeSection = sections.find((s) => s.id === activeSectionId);
  const isStandaloneRoute = !routeSection?.hasSubSection;

  const initialCollapsed = defaultCollapsed !== undefined ? defaultCollapsed : isStandaloneRoute;

  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [panelId, setPanelId] = useState(
    (routeSection?.hasSubSection ? activeSectionId : undefined) ??
      sections.find((s) => s.hasSubSection)?.id ??
      sections[0]?.id,
  );
  const [previousId, setPreviousId] = useState<string | null>(null);
  const [incomingId, setIncomingId] = useState<string | null>(null);
  const panelIdRef = useRef(panelId);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleToggle = useCallback(() => {
    setCollapsed((c) => !c);
  }, []);

  const handleAnimEnd = useCallback(() => {
    setPreviousId(null);
    setIncomingId(null);
  }, []);

  const handleNoop = useCallback(() => {}, []);

  /** Open new panel on top of current one without closing the sidebar (for committed mode) */
  const openPanelOnTop = useCallback((id: string) => {
    const prev = panelIdRef.current;
    if (prev === id) return;
    panelIdRef.current = id;
    setPreviousId(prev);
    setIncomingId(id);
    setPanelId(id);
  }, []);

  // Route changed elsewhere -> follow it with the appropriate animation / collapse state.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!activeSectionId) return;

    const currentSection = sections.find((s) => s.id === activeSectionId);
    if (!currentSection?.hasSubSection) {
      // Standalone page (Dashboard, Calendar, etc.): collapse sidebar
      if (previewTimerRef.current) {
        clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
      setCollapsed(true);
    } else {
      // Page with sub-sidebar (e.g. Customers, Team, Catalog):
      // Ensure sidebar is open and showing this route's panel
      if (panelIdRef.current !== activeSectionId) {
        openPanelOnTop(activeSectionId);
      }
      setCollapsed(false);
    }
  }, [activeSectionId, sections, openPanelOnTop]);

  // Clean up any pending preview timer on unmount
  useEffect(() => {
    return () => {
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
    };
  }, []);

  // Safety timer so rapid clicks or interrupted animations never leave an orphaned layer
  useEffect(() => {
    if (!incomingId) return;
    const timer = setTimeout(() => {
      setPreviousId(null);
      setIncomingId(null);
    }, 260); // 220ms switch duration + buffer
    return () => clearTimeout(timer);
  }, [incomingId]);

  const selectSection = (id: string) => {
    const targetSection = sections.find((s) => s.id === id);
    if (!targetSection) return;

    // 1. Standalone section without sub-options (Dashboard, Calendar, etc.)
    if (!targetSection.hasSubSection) {
      if (previewTimerRef.current) {
        clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
      setCollapsed(true);
      onNavigateStandalone?.(targetSection.href);
      return;
    }

    // 2. Target section has sub-options (Catalog, Customers, Team):

    // 2a. If sidebar was collapsed: open directly to the clicked section
    if (collapsed) {
      if (previewTimerRef.current) {
        clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
      panelIdRef.current = id;
      setPreviousId(null);
      setIncomingId(null);
      setPanelId(id);
      setCollapsed(false);
      return;
    }

    // 2b. If already open and user clicked the SAME section while on a standalone page:
    // toggle it closed
    if (panelId === id && isStandaloneRoute) {
      if (previewTimerRef.current) {
        clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
      setCollapsed(true);
      return;
    }

    // 2c. PREVIEW MODE on standalone page (e.g. on Dashboard, user opened Clients, and now clicks Team without picking an option):
    // "It should show the effect of once closing the client and then opening the team member sidebar options."
    if (isStandaloneRoute && panelId !== id) {
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
      // Step 1: Smoothly animate closing the current preview panel
      setCollapsed(true);
      // Step 2: Smoothly animate opening the new preview panel once closed
      previewTimerRef.current = setTimeout(() => {
        panelIdRef.current = id;
        setPreviousId(null);
        setIncomingId(null);
        setPanelId(id);
        setCollapsed(false);
        previewTimerRef.current = null;
      }, 200);
      return;
    }

    // 2d. COMMITTED PAGE MODE (user selected an option on sidebar, so active page is Customers/Team/Catalog: isStandaloneRoute === false):
    // "it should not close the client first and open that - it should show open on top behaviour"
    // Keep sidebar open at full width, and slide new panel in on top!
    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    openPanelOnTop(id);
  };

  const current = sections.find((s) => s.id === panelId) ?? sections[0];
  const previous = previousId ? sections.find((s) => s.id === previousId) : undefined;
  if (!current) return null;

  return (
    <aside
      className="sb hidden md:flex"
      data-collapsed={collapsed}
      data-has-subsection={routeSection?.hasSubSection ? 'true' : 'false'}
    >
      <nav className="sb-rail" aria-label="Primary navigation">
        <div className="sb-rail-top">
          {railTop}
          <ul className="sb-rail-list">
            {sections.map((s) => {
              const isRouteMatch = s.id === activeSectionId;
              const isPanelExpanded = s.id === panelId && !collapsed;

              return (
                <li key={s.id} className="w-full flex justify-center">
                  {!s.hasSubSection ? (
                    renderLink({
                      href: s.href,
                      className: 'sb-rail-btn',
                      ariaCurrent: isRouteMatch ? 'page' : undefined,
                      ariaLabel: s.label,
                      dataLabel: s.label,
                      dataRouteActive: isRouteMatch ? 'true' : undefined,
                      onClick: () => {
                        if (previewTimerRef.current) {
                          clearTimeout(previewTimerRef.current);
                          previewTimerRef.current = null;
                        }
                        setCollapsed(true);
                      },
                      children: renderRailIcon(s.icon),
                    })
                  ) : (
                    <button
                      type="button"
                      className="sb-rail-btn"
                      data-label={s.label}
                      data-route-active={isRouteMatch ? 'true' : undefined}
                      data-panel-open={isPanelExpanded && !isRouteMatch ? 'true' : undefined}
                      aria-label={s.label}
                      aria-expanded={isPanelExpanded}
                      aria-controls={`sb-panel-${s.id}`}
                      aria-current={isRouteMatch ? 'true' : undefined}
                      onClick={() => selectSection(s.id)}
                    >
                      {renderRailIcon(s.icon)}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        {railBottom && <div className="sb-rail-bottom">{railBottom}</div>}
      </nav>

      <div className="sb-slot">
        {previous && (
          <PanelLayer
            key={`prev-${previous.id}`}
            section={previous}
            previous
            collapsed={collapsed}
            activeHref={activeHref}
            renderLink={renderLink}
            onToggle={handleNoop}
            onComingSoon={onComingSoon}
          />
        )}
        <PanelLayer
          key={current.id}
          section={current}
          incoming={Boolean(incomingId && incomingId === current.id)}
          collapsed={collapsed}
          activeHref={activeHref}
          renderLink={renderLink}
          onToggle={handleToggle}
          onAnimEnd={handleAnimEnd}
          onComingSoon={onComingSoon}
        />
      </div>
    </aside>
  );
}
