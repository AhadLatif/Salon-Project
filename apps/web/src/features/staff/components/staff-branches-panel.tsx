'use client';

import { Badge, Button, Checkbox } from '@salon/ui';
import { AlertCircle, Building2, MapPin, RefreshCw } from 'lucide-react';
import { useBranches } from '@/features/branches';

interface StaffBranchesPanelProps {
  selectedBranchIds: Set<string>;
  onChangeSelectedBranches: (next: Set<string>) => void;
  primaryBranchId?: string;
  onChangePrimaryBranch?: (branchId: string | undefined) => void;
}

export function StaffBranchesPanel({
  selectedBranchIds,
  onChangeSelectedBranches,
  primaryBranchId,
  onChangePrimaryBranch,
}: StaffBranchesPanelProps) {
  const { data: branches = [], isLoading, isError, error, refetch } = useBranches();

  function toggleBranch(branchId: string) {
    const next = new Set(selectedBranchIds);
    if (next.has(branchId)) {
      next.delete(branchId);
      if (primaryBranchId === branchId) {
        const remaining = next.size > 0 ? Array.from(next)[0] : undefined;
        onChangePrimaryBranch?.(remaining);
      }
    } else {
      next.add(branchId);
      if (!primaryBranchId || !next.has(primaryBranchId)) {
        onChangePrimaryBranch?.(branchId);
      }
    }
    onChangeSelectedBranches(next);
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
        <div>
          <h2 className="text-xl font-bold text-primary flex items-center gap-2.5">
            <MapPin className="h-5 w-5" />
            <span>Locations & Branches</span>
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Assign the salon branches where this team member can accept bookings.
          </p>
        </div>
        <span className="text-xs font-bold px-3 py-1 rounded-pill bg-surface-faded border border-border text-primary self-start sm:self-auto">
          {selectedBranchIds.size} of {branches.length} assigned
        </span>
      </div>

      {isError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 p-4 rounded-card bg-danger-subtle border border-danger/30 text-sm text-danger"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-danger" />
            <span>{error instanceof Error ? error.message : 'Failed to load branches.'}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="border-danger/30 text-danger hover:bg-danger-subtle rounded-btn text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1" />
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">
          {[...Array(2)].map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: loading skeleton
            <div key={i} className="h-20 bg-surface-faded rounded-input animate-pulse" />
          ))}
        </div>
      ) : branches.length === 0 ? (
        <div className="p-6 rounded-input border border-border bg-surface flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-faded text-primary">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-base font-bold text-primary">Main Salon Location</p>
              <p className="text-xs text-muted-foreground">Primary salon premises</p>
            </div>
          </div>
          <Badge variant="secondary" className="text-xs font-semibold px-2.5 py-1">
            Default Branch
          </Badge>
        </div>
      ) : (
        <div className="space-y-4">
          {branches.map((branch, index) => {
            const isAssigned = selectedBranchIds.has(branch.id);
            const isPrimary = isAssigned && primaryBranchId === branch.id;

            return (
              <label
                key={branch.id}
                htmlFor={`branch-assign-${branch.id}`}
                className={`flex items-center justify-between p-5 rounded-card border transition-[border-color,background-color,box-shadow,transform] duration-150 cursor-pointer select-none active:scale-[0.99] ${
                  isAssigned
                    ? 'border-primary/50 bg-primary/5 shadow-sm'
                    : 'border-border/80 bg-surface hover:border-gray-400 hover:bg-surface-faded/40'
                }`}
              >
                <div className="flex items-center gap-4">
                  <Checkbox
                    id={`branch-assign-${branch.id}`}
                    checked={isAssigned}
                    onCheckedChange={() => toggleBranch(branch.id)}
                    aria-label={`Assign to ${branch.name}`}
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-base font-bold text-primary">{branch.name}</p>
                      {index === 0 && (
                        <Badge variant="secondary" className="text-xs">
                          Main location
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {isPrimary ? 'Primary working location' : 'Secondary location'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isAssigned && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onChangePrimaryBranch?.(branch.id);
                      }}
                      className={`text-xs px-3 py-1.5 rounded-pill font-semibold transition-colors ${
                        isPrimary
                          ? 'bg-primary text-white shadow-sm'
                          : 'bg-surface-faded text-muted-foreground hover:text-primary hover:bg-gray-200'
                      }`}
                    >
                      {isPrimary ? 'Primary' : 'Make primary'}
                    </button>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
