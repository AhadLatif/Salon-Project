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

interface BranchDeleteDialogProps {
  branchName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmDelete: () => void;
  isDeleting: boolean;
  errorMessage?: string | null;
}

export function BranchDeleteDialog({
  branchName,
  open,
  onOpenChange,
  onConfirmDelete,
  isDeleting,
  errorMessage,
}: BranchDeleteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="space-y-2.5">
          <div className="flex items-start gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-input border border-danger/30 bg-danger-subtle text-danger"
              aria-hidden="true"
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="space-y-1 min-w-0">
              <DialogTitle className="text-base font-bold text-primary">
                Delete Location
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
                Are you sure you want to delete{' '}
                <strong className="text-primary">{branchName}</strong>? This will remove the branch
                location, scheduled hours, and unlink associated services.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        {errorMessage && (
          <div
            role="alert"
            className="rounded-input border border-danger/30 bg-danger-subtle px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            {errorMessage}
          </div>
        )}
        <DialogFooter className="gap-2.5 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isDeleting}
            className="rounded-btn h-9 px-4 text-xs font-semibold cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onConfirmDelete}
            disabled={isDeleting}
            className="rounded-btn h-9 px-4 text-xs font-semibold cursor-pointer"
          >
            {isDeleting ? 'Deleting…' : 'Delete location'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
