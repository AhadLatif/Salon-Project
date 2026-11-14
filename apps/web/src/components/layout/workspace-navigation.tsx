'use client';

import { cn } from '@salon/ui';
import { ArrowLeft } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

interface WorkspaceNavigationContextValue {
  previousRoute: string | null;
  goBack: (fallbackHref?: string) => void;
}

const WorkspaceNavigationContext = createContext<WorkspaceNavigationContextValue | null>(null);

const TRANSIENT_ROUTE_PATTERN = /\/(new|login|register|verify|onboarding)$/;

export function isTrackableWorkspaceRoute(pathname: string): boolean {
  if (!pathname.startsWith('/partner')) return false;
  return !TRANSIENT_ROUTE_PATTERN.test(pathname);
}

/**
 * Computes the next in-workspace history stack cleanly without loops or consecutive duplicates.
 */
export function advanceWorkspaceHistory(
  stack: readonly string[],
  pathname: string | null | undefined,
  pendingPopTarget: string | null = null,
): { nextStack: string[]; consumedPopTarget: boolean } {
  if (!pathname || !isTrackableWorkspaceRoute(pathname)) {
    return { nextStack: [...stack], consumedPopTarget: false };
  }

  if (pendingPopTarget === pathname) {
    const idx = stack.lastIndexOf(pathname);
    if (idx >= 0) {
      return { nextStack: stack.slice(0, idx + 1), consumedPopTarget: true };
    }
    return { nextStack: [...stack], consumedPopTarget: true };
  }

  if (stack[stack.length - 1] === pathname) {
    return { nextStack: [...stack], consumedPopTarget: false };
  }

  if (stack.length >= 2 && stack[stack.length - 2] === pathname) {
    return { nextStack: stack.slice(0, -1), consumedPopTarget: false };
  }

  return { nextStack: [...stack.slice(-19), pathname], consumedPopTarget: false };
}

/**
 * Tracks in-workspace navigation history so module Back controls return to the
 * caller's previous screen (e.g. /partner/menu or /partner/dashboard) without loops.
 */
export function WorkspaceNavigationProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [stack, setStack] = useState<string[]>(() =>
    pathname && isTrackableWorkspaceRoute(pathname) ? [pathname] : [],
  );
  const navigatingBackToRef = useRef<string | null>(null);

  useEffect(() => {
    setStack((prev) => {
      const { nextStack, consumedPopTarget } = advanceWorkspaceHistory(
        prev,
        pathname,
        navigatingBackToRef.current,
      );
      if (consumedPopTarget) {
        navigatingBackToRef.current = null;
      }
      if (
        nextStack.length === prev.length &&
        nextStack.every((entry, idx) => entry === prev[idx])
      ) {
        return prev;
      }
      return nextStack;
    });
  }, [pathname]);

  const previousRoute = stack.length >= 2 ? (stack[stack.length - 2] ?? null) : null;

  const goBack = useCallback(
    (fallbackHref = '/partner/dashboard') => {
      if (previousRoute && previousRoute !== pathname) {
        navigatingBackToRef.current = previousRoute;
        router.push(previousRoute);
        return;
      }

      if (typeof window !== 'undefined' && window.history.length > 1 && document.referrer) {
        try {
          const refUrl = new URL(document.referrer);
          if (refUrl.origin === window.location.origin && refUrl.pathname !== pathname) {
            router.back();
            return;
          }
        } catch {
          // Ignore malformed referrer and fall back to explicit destination
        }
      }

      router.push(fallbackHref);
    },
    [previousRoute, pathname, router],
  );

  const value = useMemo(
    () => ({
      previousRoute,
      goBack,
    }),
    [previousRoute, goBack],
  );

  return (
    <WorkspaceNavigationContext.Provider value={value}>
      {children}
    </WorkspaceNavigationContext.Provider>
  );
}

/**
 * Returns a resilient back navigation handler that returns to the prior workspace
 * screen when available, falling back cleanly to `fallbackHref` on cold visits.
 */
export function useSmartBack(fallbackHref = '/partner/dashboard') {
  const ctx = useContext(WorkspaceNavigationContext);
  const router = useRouter();

  return useCallback(() => {
    if (ctx) {
      ctx.goBack(fallbackHref);
      return;
    }
    router.push(fallbackHref);
  }, [ctx, fallbackHref, router]);
}

export interface WorkspaceBackButtonProps {
  fallbackHref?: string;
  label?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Standardized accessible back button obeying 44x44px touch target guidelines.
 */
export function WorkspaceBackButton({
  fallbackHref = '/partner/dashboard',
  label,
  ariaLabel = 'Go back',
  className,
}: WorkspaceBackButtonProps) {
  const handleBack = useSmartBack(fallbackHref);

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label={ariaLabel}
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full text-muted-foreground transition-colors duration-150 hover:bg-surface-faded hover:text-primary cursor-pointer',
        label ? 'px-3 -ml-2 text-xs font-semibold' : 'size-11 -ml-2',
        className,
      )}
    >
      <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
      {label ? <span>{label}</span> : null}
    </button>
  );
}
