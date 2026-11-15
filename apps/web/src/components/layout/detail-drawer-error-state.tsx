'use client';

import { Button } from '@salon/ui';
import { AlertCircle, RotateCcw, ShieldAlert } from 'lucide-react';
import { ApiError } from '@/lib/api-client';

export interface DetailErrorPresentation {
  kind: 'not_found' | 'forbidden' | 'retryable';
  title: string;
  description: string;
  canRetry: boolean;
}

/**
 * Pure classifier for detail-drawer load failures (FE-19).
 * Separates 404 (not found), 403 (permission denied), and transient/server failures.
 */
export function resolveDetailErrorPresentation(
  error: unknown,
  entityLabel: string,
): DetailErrorPresentation {
  const status = error instanceof ApiError ? error.status : undefined;
  const capitalized = entityLabel.charAt(0).toUpperCase() + entityLabel.slice(1);

  if (status === 404) {
    return {
      kind: 'not_found',
      title: `${capitalized} not found`,
      description: `This ${entityLabel} could not be found. It may have been removed or moved.`,
      canRetry: false,
    };
  }

  if (status === 403) {
    return {
      kind: 'forbidden',
      title: 'Access restricted',
      description: `You don't have permission to view this ${entityLabel}'s details.`,
      canRetry: false,
    };
  }

  return {
    kind: 'retryable',
    title: `Unable to load ${entityLabel}`,
    description:
      error instanceof Error && error.message
        ? error.message
        : `We couldn't load this ${entityLabel}'s details. Check your connection and try again.`,
    canRetry: true,
  };
}

export interface DetailDrawerErrorStateProps {
  error: unknown;
  entityLabel: string;
  onRetry: () => void;
  onClose?: () => void;
}

export function DetailDrawerErrorState({
  error,
  entityLabel,
  onRetry,
  onClose,
}: DetailDrawerErrorStateProps) {
  const presentation = resolveDetailErrorPresentation(error, entityLabel);
  const Icon = presentation.kind === 'forbidden' ? ShieldAlert : AlertCircle;

  return (
    <div
      role="alert"
      className="rounded-card border border-danger/30 bg-surface p-6 sm:p-8 shadow-sm text-center space-y-4 max-w-md mx-auto my-6"
    >
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-danger-subtle text-danger">
        <Icon className="h-5 w-5" />
      </div>
      <div className="space-y-1">
        <h4 className="text-base font-bold text-primary">{presentation.title}</h4>
        <p className="text-xs text-muted-foreground leading-relaxed">{presentation.description}</p>
      </div>
      <div className="flex items-center justify-center gap-2.5 pt-1">
        {presentation.canRetry && (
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
        )}
        {onClose && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="rounded-btn text-xs font-semibold px-4 h-9 cursor-pointer"
          >
            Close
          </Button>
        )}
      </div>
    </div>
  );
}

export interface DetailRefreshBannerProps {
  error: unknown;
  entityLabel: string;
  onRetry: () => void;
}

/**
 * Explicit refresh-failure notice shown above cached detail data when a background
 * or manual refetch fails while stale data is still mounted (FE-19).
 */
export function DetailRefreshBanner({ error, entityLabel, onRetry }: DetailRefreshBannerProps) {
  const presentation = resolveDetailErrorPresentation(error, entityLabel);

  return (
    <div
      role="alert"
      className="mb-4 flex items-center justify-between gap-3 rounded-input border border-danger/30 bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 text-danger" />
        <span className="font-medium truncate">
          Showing last loaded {entityLabel} — {presentation.description}
        </span>
      </div>
      {presentation.canRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="rounded-btn h-7 px-3 text-xs font-semibold border-danger/30 text-danger hover:bg-surface shrink-0 gap-1 cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Retry</span>
        </Button>
      )}
    </div>
  );
}
