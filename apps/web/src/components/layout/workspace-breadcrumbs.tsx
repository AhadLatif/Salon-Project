import { cn } from '@salon/ui';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';

export interface WorkspaceBreadcrumbItem {
  label: string;
  href?: string;
}

export interface WorkspaceBreadcrumbsProps {
  items: readonly WorkspaceBreadcrumbItem[];
  className?: string;
}

/**
 * WAI-ARIA compliant breadcrumb trail for consistent hierarchy across partner workspace pages.
 */
export function WorkspaceBreadcrumbs({ items, className }: WorkspaceBreadcrumbsProps) {
  if (items.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={cn('min-w-0', className)}>
      <ol className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          const itemKey = item.href ? `${item.href}:${item.label}` : item.label;
          return (
            <li key={itemKey} className="inline-flex min-w-0 items-center gap-1">
              {idx > 0 ? (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-gray-400" aria-hidden="true" />
              ) : null}

              {isLast || !item.href ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className={cn(
                    'truncate px-1 py-0.5',
                    isLast ? 'font-semibold text-primary' : 'text-muted-foreground',
                  )}
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  href={item.href}
                  className="inline-flex min-h-7 items-center rounded-pill px-2 py-0.5 -mx-1 font-medium text-muted-foreground transition-colors duration-150 hover:bg-surface-faded hover:text-primary"
                >
                  <span className="truncate">{item.label}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
