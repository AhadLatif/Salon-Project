'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

interface VenueFeedRailProps {
  title: string;
  subtitle?: string;
  viewAllHref?: string;
  children: ReactNode;
}

export function VenueFeedRail({ title, subtitle, viewAllHref, children }: VenueFeedRailProps) {
  return (
    <section className="space-y-3.5 py-4">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-primary">{title}</h2>
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
        </div>
        {viewAllHref && (
          <Link
            href={viewAllHref}
            className="text-xs font-semibold text-primary hover:underline pb-0.5 shrink-0"
          >
            See all →
          </Link>
        )}
      </div>

      {/* Responsive Grid: 1 col on small phone, 2 cols on tablet, 3 on desktop */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">{children}</div>
    </section>
  );
}
