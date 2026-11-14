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
import { AlertCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { RbacApiError } from '../api';
import { useDeleteCustomRole } from '../hooks';
import type { Role } from '../types';

interface RoleDeleteDialogProps {
  role: Role | null;
  isOpen: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}

export function RoleDeleteDialog({ role, isOpen, onClose, onDeleted }: RoleDeleteDialogProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const deleteMutation = useDeleteCustomRole();

  if (!role) return null;

  async function handleDelete() {
    if (!role) return;
    setErrorMessage(null);

    try {
      await deleteMutation.mutateAsync(role.id);
      toast.success(`Permission role "${role.name}" was deleted.`);
      onClose();
      onDeleted?.();
    } catch (err) {
      if (err instanceof RbacApiError) {
        setErrorMessage(err.message);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to delete role.');
      }
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md space-y-4">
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
                Delete permission role
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
                Are you sure you want to delete the{' '}
                <strong className="text-primary font-semibold">&ldquo;{role.name}&rdquo;</strong>{' '}
                role? This will permanently remove this role and its permission allocations from
                your workspace.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {errorMessage && (
          <div className="rounded-input border border-danger/30 bg-danger-subtle p-3 flex items-start gap-2 text-xs text-danger">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <p>{errorMessage}</p>
          </div>
        )}

        <DialogFooter className="gap-2.5 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={deleteMutation.isPending}
            className="rounded-btn text-xs font-semibold h-9 px-4 cursor-pointer"
          >
            Cancel
          </Button>

          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
            className="rounded-btn text-xs font-semibold h-9 px-4 gap-1.5 cursor-pointer"
          >
            {deleteMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{deleteMutation.isPending ? 'Deleting…' : 'Delete role'}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
