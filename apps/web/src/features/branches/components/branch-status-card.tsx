'use client';

import { Badge, Button } from '@salon/ui';
import { Trash2 } from 'lucide-react';
import { useCapability } from '@/features/rbac';
import { branchAccess } from '../access';
import type { Branch } from '../types';

interface BranchStatusCardProps {
  branch: Branch;
  onDelete: () => void;
  isDeleting?: boolean;
}

export function BranchStatusCard({ branch, onDelete, isDeleting = false }: BranchStatusCardProps) {
  const { allowed: canDelete } = useCapability(branchAccess.delete);

  return (
    <div className="mt-5 p-4 rounded-card border border-border bg-surface shadow-sm text-sm space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground font-medium text-xs">Status</span>
        <Badge variant={branch.status === 'active' ? 'outline' : 'secondary'} className="text-2xs">
          {branch.status === 'active'
            ? 'Active'
            : branch.status === 'inactive'
              ? 'Inactive'
              : 'Archived'}
        </Badge>
      </div>

      <div className="text-2xs text-muted-foreground space-y-1 border-t border-border/50 pt-2.5">
        <div className="flex justify-between">
          <span>Created</span>
          <span className="font-medium text-primary">
            {new Date(branch.createdAt).toLocaleDateString()}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Currency</span>
          <span className="font-medium text-primary">{branch.currency}</span>
        </div>
      </div>

      {canDelete && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isDeleting}
          onClick={onDelete}
          className="w-full justify-center gap-1.5 rounded-btn text-xs font-semibold text-danger border-border hover:bg-danger-subtle hover:text-danger cursor-pointer shadow-sm"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete Location</span>
        </Button>
      )}
    </div>
  );
}
