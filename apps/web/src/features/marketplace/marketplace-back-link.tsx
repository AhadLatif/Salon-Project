'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { getMarketplaceBackTarget } from './marketplace-history';

export function MarketplaceBackLink({
  fallback,
  className,
  label = 'Back',
  onStepBack,
}: {
  fallback: string;
  className?: string;
  label?: string;
  onStepBack?: () => void;
}) {
  return (
    <Link
      href={fallback}
      className={className}
      onNavigate={(event) => {
        if (onStepBack) {
          event.preventDefault();
          onStepBack();
        } else if (getMarketplaceBackTarget()) {
          event.preventDefault();
          window.history.back();
        }
      }}
    >
      <ArrowLeft size={17} aria-hidden="true" /> {label}
    </Link>
  );
}
