'use client';

import { Badge, Button } from '@salon/ui';
import { Loader2, X } from 'lucide-react';
import Link from 'next/link';

interface StaffEditorHeaderProps {
  pageTitle: string;
  isEditing: boolean;
  memberStatus?: string;
  isSubmitting: boolean;
  isSubmitDisabled: boolean;
  onSubmit: () => void;
  onClose?: () => void;
  readOnly?: boolean;
}

export function StaffEditorHeader({
  pageTitle,
  isEditing,
  memberStatus,
  isSubmitting,
  isSubmitDisabled,
  onSubmit,
  onClose,
  readOnly = false,
}: StaffEditorHeaderProps) {
  return (
    <div className="bg-surface/95 backdrop-blur-md px-4 sm:px-8 py-3.5 sm:py-4 border-b border-border shrink-0">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-primary truncate">
            {pageTitle}
          </h1>
          {isEditing && memberStatus && (
            <Badge
              variant={memberStatus === 'active' ? 'success' : 'muted'}
              className="text-xs hidden sm:inline-flex capitalize shrink-0"
            >
              {memberStatus}
            </Badge>
          )}
          {readOnly && (
            <Badge variant="muted" className="text-xs hidden sm:inline-flex capitalize shrink-0">
              View only
            </Badge>
          )}
        </div>

        {/* Mobile View: X Close Icon Button (< lg) matching Fresha mobile design */}
        <div className="flex lg:hidden items-center">
          {onClose ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              aria-label="Close"
              className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none interactive-press-icon"
            >
              <X className="h-6 w-6 stroke-[2]" />
            </button>
          ) : (
            <Link
              href="/partner/team"
              aria-label="Close"
              className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer interactive-press-icon"
            >
              <X className="h-6 w-6 stroke-[2]" />
            </Link>
          )}
        </div>

        {/* Desktop View: Close and Save / Add Pill Buttons (≥ lg) */}
        <div className="hidden lg:flex items-center gap-3">
          {onClose ? (
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-btn text-sm font-semibold h-10 px-5 border-border hover:bg-surface-faded interactive-press-subtle"
            >
              Close
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              asChild
              className="rounded-btn text-sm font-semibold h-10 px-5 border-border hover:bg-surface-faded interactive-press-subtle"
            >
              <Link href="/partner/team">Close</Link>
            </Button>
          )}

          {!readOnly &&
            (!isEditing ? (
              <Button
                type="button"
                onClick={onSubmit}
                disabled={isSubmitting || isSubmitDisabled}
                className="rounded-btn text-sm font-semibold h-10 px-6 bg-primary text-primary-foreground shadow-sm hover:bg-gray-800 interactive-press-subtle"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Adding…</span>
                  </span>
                ) : (
                  'Add team member'
                )}
              </Button>
            ) : (
              <Button
                type="button"
                onClick={onSubmit}
                disabled={isSubmitting || isSubmitDisabled}
                className="rounded-btn text-sm font-semibold h-10 px-6 bg-primary text-primary-foreground shadow-sm hover:bg-gray-800 interactive-press-subtle"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving…</span>
                  </span>
                ) : (
                  'Save changes'
                )}
              </Button>
            ))}
        </div>
      </div>
    </div>
  );
}
