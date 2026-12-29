'use client';
import { ArrowLeft, MapPin, Scissors, Share2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { PublicBusinessDetail } from '../types';

interface SalonHeaderProps {
  salon: PublicBusinessDetail;
  primaryBranch: PublicBusinessDetail['branches'][number] | undefined;
}

export function SalonHeader({ salon, primaryBranch }: SalonHeaderProps) {
  const router = useRouter();

  async function handleShare() {
    try {
      if (navigator.share) {
        await navigator.share({ title: salon.name, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success('Salon link copied to clipboard');
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        toast.error('Could not share the salon link');
      }
    }
  }

  return (
    <div className="space-y-4">
      {/* Top Mobile Actions Bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex h-10 w-10 items-center justify-center rounded-btn text-muted-foreground hover:bg-surface-faded hover:text-primary transition-colors cursor-pointer"
          aria-label="Back to salons"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="flex h-10 w-10 items-center justify-center rounded-btn text-muted-foreground hover:bg-surface-faded hover:text-primary transition-colors cursor-pointer"
            aria-label="Share salon"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Salon Gallery / Hero Photo */}
      <div className="relative h-56 sm:h-72 w-full rounded-card border border-border bg-gradient-to-tr from-gray-950 via-gray-900 to-gray-800 overflow-hidden flex items-center justify-center shadow-sm">
        <div className="flex flex-col items-center justify-center text-white/50 select-none">
          <span className="flex h-16 w-16 items-center justify-center rounded-modal bg-white/10 backdrop-blur-xs text-white shadow-sm">
            <Scissors className="h-8 w-8" strokeWidth={2} />
          </span>
          <span className="mt-3 text-xs font-bold uppercase tracking-wider text-white/70">
            {salon.name}
          </span>
        </div>
      </div>

      {/* Title & Metadata (Matching Salon-detail-page-1.png) */}
      <div className="space-y-2 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-primary">
            {salon.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {primaryBranch && (
            <div className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span>
                {primaryBranch.addressLine1}, {primaryBranch.city}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
