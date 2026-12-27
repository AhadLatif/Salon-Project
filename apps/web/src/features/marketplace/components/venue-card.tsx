import { MapPin, Scissors } from 'lucide-react';
import Link from 'next/link';
import type { PublicBusinessDetail } from '../types';

export function VenueCard({ business }: { business: PublicBusinessDetail }) {
  const branch = business.branches[0];

  return (
    <article className="flex flex-col overflow-hidden rounded-card border border-border bg-surface shadow-sm">
      <div
        aria-hidden="true"
        className="flex h-44 items-center justify-center bg-surface-faded text-muted-foreground"
      >
        <Scissors className="size-8" />
      </div>
      <div className="space-y-2 p-4 sm:p-5">
        <Link
          href={branch ? `/a/${business.slug}?branchId=${branch.id}` : `/a/${business.slug}`}
          className="block text-sm font-semibold text-primary hover:underline"
        >
          {business.name}
        </Link>
        {branch && (
          <p className="flex gap-1.5 text-xs text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{[branch.addressLine1, branch.city].filter(Boolean).join(', ')}</span>
          </p>
        )}
      </div>
    </article>
  );
}
