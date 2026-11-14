'use client';

import { Button } from '@salon/ui';
import { Shield, X } from 'lucide-react';

interface StaffBulkActionBarProps {
  selectedCount: number;
  onOpenAssignRole: () => void;
  onClearSelection: () => void;
}

export function StaffBulkActionBar({
  selectedCount,
  onOpenAssignRole,
  onClearSelection,
}: StaffBulkActionBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 max-w-xl w-[calc(100%-2rem)] sm:w-auto animate-dock-enter">
      <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4 px-4 py-2.5 rounded-pill bg-gray-900 text-white shadow-xl border border-gray-800">
        <div className="flex items-center gap-2">
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white/20 px-1.5 text-2xs font-bold text-white">
            {selectedCount}
          </span>
          <span className="text-xs font-semibold whitespace-nowrap">
            {selectedCount === 1 ? 'team member' : 'team members'} selected
          </span>
        </div>

        <div className="h-4 w-px bg-white/20 shrink-0" />

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={onOpenAssignRole}
            className="rounded-btn text-xs font-semibold h-8 px-3.5 gap-1.5 bg-white text-gray-900 hover:bg-gray-100 cursor-pointer shrink-0"
          >
            <Shield className="h-3.5 w-3.5 text-gray-900" />
            <span>Assign role</span>
          </Button>

          <button
            type="button"
            onClick={onClearSelection}
            className="p-1 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            title="Deselect all"
            aria-label="Deselect all"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
