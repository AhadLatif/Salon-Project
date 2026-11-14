'use client';

import { Button } from '@salon/ui';
import { AlertCircle, RotateCcw } from 'lucide-react';
import Link from 'next/link';

interface ServiceNotFoundStateProps {
  onRetry: () => void;
}

export function ServiceNotFoundState({ onRetry }: ServiceNotFoundStateProps) {
  return (
    <div className="rounded-card border border-danger/30 bg-surface p-8 shadow-sm text-center space-y-4 max-w-lg mx-auto my-8">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-danger-subtle text-danger">
        <AlertCircle className="h-5 w-5" />
      </div>
      <div>
        <h2 className="text-base font-bold text-primary">Service not found</h2>
        <p className="text-xs text-muted-foreground mt-1">
          Unable to load treatment details. The service may have been removed or deactivated.
        </p>
      </div>
      <div className="flex items-center justify-center gap-3 pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="rounded-btn text-xs font-semibold px-4 h-9 gap-1.5 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Try again</span>
        </Button>
        <Button
          asChild
          type="button"
          size="sm"
          className="rounded-btn bg-primary text-primary-foreground text-xs font-semibold px-4 h-9"
        >
          <Link href="/partner/services">Back to services</Link>
        </Button>
      </div>
    </div>
  );
}
