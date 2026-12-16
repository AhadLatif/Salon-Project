'use client';

import { RefreshCw, Users } from 'lucide-react';
import { useCapability } from '@/features/rbac';
import { appointmentAccess } from '../access';

interface CalendarMobileFabsProps {
  onRefresh: () => void;
  onOpenTeamSelector: () => void;
  isRefreshing?: boolean;
}

export function CalendarMobileFabs({
  onRefresh,
  onOpenTeamSelector,
  isRefreshing = false,
}: CalendarMobileFabsProps) {
  const { allowed: canViewAllStaff } = useCapability(appointmentAccess.viewAllStaffCalendars);

  return (
    <div className="md:hidden fixed bottom-20 right-4 z-40 flex flex-col items-center gap-2.5">
      {/* 1. Sync / Refresh Calendar FAB */}
      <button
        type="button"
        onClick={onRefresh}
        disabled={isRefreshing}
        aria-busy={isRefreshing}
        aria-label="Refresh calendar"
        className="flex h-11 w-11 items-center justify-center rounded-full bg-surface border border-border shadow-md text-primary hover:bg-surface-faded transition-colors duration-150 cursor-pointer"
      >
        <RefreshCw
          className={`h-5 w-5 text-muted-foreground ${isRefreshing ? 'animate-spin text-primary' : ''}`}
        />
      </button>

      {/* 2. Team Members Selector FAB (Fresha Image 1) - Only if permitted to view other staff */}
      {canViewAllStaff && (
        <button
          type="button"
          onClick={onOpenTeamSelector}
          aria-label="Filter team members"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-surface border border-border shadow-lg text-primary hover:bg-surface-faded transition-colors duration-150 cursor-pointer"
        >
          <Users className="h-5 w-5 text-primary" />
        </button>
      )}
    </div>
  );
}
