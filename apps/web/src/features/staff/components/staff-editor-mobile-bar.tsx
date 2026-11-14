'use client';

import { Button } from '@salon/ui';
import { Loader2 } from 'lucide-react';

interface StaffEditorMobileBarProps {
  isEditing: boolean;
  isSubmitting: boolean;
  isSubmitDisabled: boolean;
  onSubmit: () => void;
  readOnly?: boolean;
}

export function StaffEditorMobileBar({
  isEditing,
  isSubmitting,
  isSubmitDisabled,
  onSubmit,
  readOnly = false,
}: StaffEditorMobileBarProps) {
  if (readOnly) return null;

  return (
    <div className="lg:hidden shrink-0 border-t border-border bg-surface/95 backdrop-blur-md px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] z-20">
      {!isEditing ? (
        <Button
          type="button"
          onClick={onSubmit}
          disabled={isSubmitting || isSubmitDisabled}
          className="w-full rounded-btn text-sm sm:text-base font-semibold h-11 sm:h-12 bg-primary text-primary-foreground shadow-sm hover:bg-gray-800 cursor-pointer"
        >
          {isSubmitting ? (
            <span className="flex items-center justify-center gap-2">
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
          className="w-full rounded-btn text-sm sm:text-base font-semibold h-11 sm:h-12 bg-primary text-primary-foreground shadow-sm hover:bg-gray-800 cursor-pointer"
        >
          {isSubmitting ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Saving…</span>
            </span>
          ) : (
            'Save changes'
          )}
        </Button>
      )}
    </div>
  );
}
