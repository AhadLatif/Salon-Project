'use client';

import { Button } from '@salon/ui';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useEffect } from 'react';
import { PublicStatus } from '@/features/marketplace/public-status';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('App Error:', error);
  }, [error]);

  return (
    <PublicStatus
      icon={<AlertCircle size={23} />}
      title="Something went wrong"
      message="The page couldn’t finish loading. Try again, or reload the page if the problem continues."
    >
      <Button onClick={() => reset()}>
        <RefreshCw size={17} aria-hidden="true" /> Try again
      </Button>
      <Button onClick={() => window.location.reload()} variant="outline">
        Reload page
      </Button>
    </PublicStatus>
  );
}
