'use client';

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@salon/ui';
import { AlertTriangle } from 'lucide-react';
import { useRef } from 'react';

export interface EditorUnsavedChangesDialogProps {
  open: boolean;
  onKeepEditing: () => void;
  onDiscardChanges: () => void;
}

/**
 * Shared confirmation modal for dirty editor dismissal (FE-08).
 * Defaults focus to the safe action ("Keep editing") so pressing Enter or Escape
 * preserves the user's draft and returns focus to the editor.
 */
export function EditorUnsavedChangesDialog({
  open,
  onKeepEditing,
  onDiscardChanges,
}: EditorUnsavedChangesDialogProps) {
  const keepEditingRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onKeepEditing();
        }
      }}
    >
      <DialogContent
        className="sm:max-w-md"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          keepEditingRef.current?.focus();
        }}
      >
        <DialogHeader className="space-y-2.5">
          <div className="flex items-start gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-input border border-border bg-surface-faded text-primary"
              aria-hidden="true"
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="space-y-1 min-w-0">
              <DialogTitle className="text-base font-bold text-primary">
                Discard unsaved changes?
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
                You have unsaved changes that will be lost if you close this editor.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <DialogFooter className="gap-2.5 pt-2">
          <Button
            ref={keepEditingRef}
            type="button"
            variant="outline"
            onClick={onKeepEditing}
            className="rounded-btn h-9 px-4 text-xs font-semibold cursor-pointer"
          >
            Keep editing
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onDiscardChanges}
            className="rounded-btn h-9 px-4 text-xs font-semibold cursor-pointer"
          >
            Discard changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
