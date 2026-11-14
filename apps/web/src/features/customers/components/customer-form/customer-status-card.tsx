'use client';

import { Badge, Button } from '@salon/ui';
import { Archive, ArchiveRestore } from 'lucide-react';
import type { Customer } from '../../types';

interface CustomerStatusCardProps {
  customer: Customer;
  onToggleArchive: () => void;
  isPending?: boolean;
}

export function CustomerStatusCard({
  customer,
  onToggleArchive,
  isPending = false,
}: CustomerStatusCardProps) {
  const isArchived = customer.status === 'archived';

  return (
    <div className="p-4 rounded-card border border-border bg-surface shadow-sm text-sm space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground font-medium text-xs">Status</span>
        <Badge variant={isArchived ? 'secondary' : 'outline'}>{customer.status}</Badge>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={onToggleArchive}
        className="w-full justify-center gap-2 rounded-btn text-xs font-semibold cursor-pointer shadow-sm"
      >
        {isArchived ? (
          <>
            <ArchiveRestore className="h-3.5 w-3.5" />
            <span>Restore Client</span>
          </>
        ) : (
          <>
            <Archive className="h-3.5 w-3.5" />
            <span>Archive Client</span>
          </>
        )}
      </Button>
    </div>
  );
}
