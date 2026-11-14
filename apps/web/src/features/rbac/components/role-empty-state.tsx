'use client';

import { Button } from '@salon/ui';
import { Plus, Shield } from 'lucide-react';
import Link from 'next/link';

interface RoleEmptyStateProps {
  hasFilters?: boolean;
  onClearFilters?: () => void;
}

export function RoleEmptyState({ hasFilters, onClearFilters }: RoleEmptyStateProps) {
  if (hasFilters) {
    return (
      <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-border bg-surface p-12 text-center animate-fade-in">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-faded border border-border text-muted-foreground mb-4">
          <Shield className="h-6 w-6" />
        </div>
        <h3 className="text-base font-bold text-primary">No roles match your search</h3>
        <p className="text-xs text-muted-foreground max-w-sm mt-1.5 mb-6">
          Try adjusting your search query or role type filter to find what you are looking for.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={onClearFilters}
          className="rounded-btn text-xs font-semibold h-9 px-4 cursor-pointer"
        >
          Clear filters
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-border bg-surface p-12 text-center animate-fade-in">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-faded border-2 border-primary/20 text-primary mb-4 shadow-sm">
        <Shield className="h-7 w-7" />
      </div>
      <h3 className="text-lg font-bold text-primary">No custom roles created</h3>
      <p className="text-xs text-muted-foreground max-w-md mt-1.5 mb-6 leading-relaxed">
        System roles like Owner are pre-configured. Create custom roles to grant tailored access
        levels to team members, specialists, or managers across your workspace.
      </p>
      <Button
        asChild
        className="rounded-btn text-xs font-semibold h-9 px-4 gap-2 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer shadow-sm"
      >
        <Link href="/partner/roles/new">
          <Plus className="h-4 w-4" />
          <span>Add custom role</span>
        </Link>
      </Button>
    </div>
  );
}
