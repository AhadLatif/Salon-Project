'use client';

import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@salon/ui';
import { Clock, MapPin, MoreVertical, Pencil, Phone, Store, Trash2 } from 'lucide-react';
import { useCapability } from '@/features/rbac';
import { branchAccess } from '../access';
import type { Branch } from '../types';

interface BranchCardProps {
  branch: Branch;
  onSelect: (branch: Branch) => void;
  onEdit?: (branch: Branch) => void;
  onDelete?: (branch: Branch) => void;
}

export function BranchCard({ branch, onSelect, onEdit, onDelete }: BranchCardProps) {
  const { allowed: canEdit } = useCapability(branchAccess.editBasics);
  const { allowed: canDelete } = useCapability(branchAccess.delete);

  // Determine today's opening hours (JS getDay: 0=Sun, 1=Mon, ..., 6=Sat. Backend: 1=Mon ... 7=Sun)
  const currentJsDay = new Date().getDay();
  const currentBackendDay = currentJsDay === 0 ? 7 : currentJsDay;
  const todayHour = branch.openingHours?.find((h) => h.dayOfWeek === currentBackendDay);

  let todayText = 'Closed today';
  if (todayHour && !todayHour.isClosed && todayHour.opensAt && todayHour.closesAt) {
    todayText = `Today: ${todayHour.opensAt.slice(0, 5)} - ${todayHour.closesAt.slice(0, 5)}`;
  }

  const statusLabel =
    branch.status === 'active' ? 'Active' : branch.status === 'inactive' ? 'Inactive' : 'Archived';

  return (
    <div className="group relative flex items-center justify-between gap-4 p-4 rounded-card border border-border bg-surface hover:border-gray-300 hover:shadow-sm active:scale-[0.99] transition-[border-color,box-shadow,transform] duration-150 ease-out transform-gpu select-none">
      <button
        type="button"
        onClick={() => onSelect(branch)}
        className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-none"
      >
        <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-faded border-2 border-primary/60 text-primary font-bold text-sm shadow-sm">
          <Store className="h-6 w-6" />
        </div>

        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold text-primary truncate group-hover:underline">
              {branch.name}
            </h4>
            <Badge
              variant={branch.status === 'active' ? 'outline' : 'secondary'}
              className="text-2xs"
            >
              {statusLabel}
            </Badge>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground truncate">
            <span className="flex items-center gap-1 truncate">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">
                {branch.city}, {branch.countryCode}
              </span>
            </span>
            <span>•</span>
            <span className="flex items-center gap-1 shrink-0 font-medium text-gray-700">
              <Clock className="h-3 w-3 text-muted-foreground" />
              <span>{todayText}</span>
            </span>
            {branch.phoneNumber && (
              <>
                <span>•</span>
                <span className="flex items-center gap-1 shrink-0">
                  <Phone className="h-3 w-3 text-muted-foreground" />
                  <span>{branch.phoneNumber}</span>
                </span>
              </>
            )}
          </div>
        </div>
      </button>

      {/* Action dots menu */}
      <div className="shrink-0 relative z-10">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Location actions"
              className="h-9 w-9 p-0 rounded-btn text-muted-foreground hover:text-primary"
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={() => onSelect(branch)} className="gap-2 text-xs">
              <Store className="h-3.5 w-3.5" />
              <span>View details</span>
            </DropdownMenuItem>
            {onEdit && canEdit && (
              <DropdownMenuItem onClick={() => onEdit(branch)} className="gap-2 text-xs">
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit location</span>
              </DropdownMenuItem>
            )}
            {onDelete && canDelete && (
              <DropdownMenuItem
                onClick={() => onDelete(branch)}
                className="gap-2 text-xs text-danger focus:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5 text-danger" />
                <span>Delete location</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
