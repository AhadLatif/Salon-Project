'use client';

import { Badge, Checkbox } from '@salon/ui';
import { Building2, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { useBranches } from '@/features/branches/hooks';
import {
  useAssignServiceToBranch,
  useServiceBranches,
  useUnassignServiceFromBranch,
} from '../../hooks';

interface ServiceLocationsTabProps {
  serviceId?: string;
  selectedBranchIds: Set<string>;
  onToggleBranch: (branchId: string) => void;
  isEditing: boolean;
}

export function ServiceLocationsTab({
  serviceId,
  selectedBranchIds,
  onToggleBranch,
  isEditing,
}: ServiceLocationsTabProps) {
  const { data: branches = [], isLoading: isLoadingBranches } = useBranches();
  const { data: assignedBranches = [], isLoading: isLoadingAssigned } = useServiceBranches(
    serviceId ?? null,
  );

  const assignMutation = useAssignServiceToBranch();
  const unassignMutation = useUnassignServiceFromBranch();

  const assignedBranchIds = isEditing
    ? new Set(assignedBranches.map((b) => b.branchId))
    : selectedBranchIds;

  async function handleToggle(branchId: string, branchName: string) {
    if (!isEditing || !serviceId) {
      onToggleBranch(branchId);
      return;
    }

    try {
      if (assignedBranchIds.has(branchId)) {
        await unassignMutation.mutateAsync({ serviceId, branchId });
        toast.success(`Removed "${branchName}" from service locations`);
      } else {
        await assignMutation.mutateAsync({
          serviceId,
          payload: { branchId },
        });
        toast.success(`Assigned "${branchName}" to service locations`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update location assignment');
    }
  }

  const isPending = assignMutation.isPending || unassignMutation.isPending;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-primary flex items-center gap-2">
          <MapPin className="h-5 w-5" />
          <span>Locations</span>
        </h2>
        <p className="text-xs text-muted-foreground mt-1">
          Select which salon locations offer this treatment service to clients.
        </p>
      </div>

      {isLoadingBranches || (isEditing && isLoadingAssigned) ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-20 bg-surface-faded rounded-card" />
          <div className="h-20 bg-surface-faded rounded-card" />
        </div>
      ) : branches.length === 0 ? (
        <div className="rounded-card border border-border bg-surface p-8 text-center space-y-2">
          <Building2 className="h-8 w-8 text-muted-foreground mx-auto" />
          <p className="text-sm font-semibold text-primary">No branches found</p>
          <p className="text-xs text-muted-foreground">
            Create a branch location first under Locations to offer services.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {branches.map((branch) => {
            const isAssigned = assignedBranchIds.has(branch.id);
            const address = [branch.addressLine1, branch.city, branch.postalCode]
              .filter(Boolean)
              .join(', ');

            return (
              <label
                key={branch.id}
                htmlFor={`branch-loc-${branch.id}`}
                className={`flex items-center justify-between p-4 rounded-card border transition-colors cursor-pointer select-none ${
                  isAssigned
                    ? 'border-primary/40 bg-surface shadow-sm'
                    : 'border-border bg-surface-faded/40 hover:bg-surface-faded/70'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Checkbox
                    id={`branch-loc-${branch.id}`}
                    checked={isAssigned}
                    disabled={isPending}
                    onCheckedChange={() => !isPending && handleToggle(branch.id, branch.name)}
                    aria-label={`Assign to ${branch.name}`}
                  />

                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-primary truncate">{branch.name}</p>
                      <Badge
                        variant={branch.status === 'active' ? 'outline' : 'secondary'}
                        className="text-2xs"
                      >
                        {branch.status === 'active' ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    {address && <p className="text-xs text-muted-foreground truncate">{address}</p>}
                  </div>
                </div>

                <span className="text-xs font-semibold text-muted-foreground shrink-0 pl-2">
                  {isAssigned ? 'Assigned' : 'Not offered'}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
