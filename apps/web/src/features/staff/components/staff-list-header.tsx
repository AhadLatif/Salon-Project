'use client';

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@salon/ui';
import { ArrowLeft, ChevronDown, MoreVertical, Plus, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { WorkspaceBreadcrumbs } from '@/components/layout/workspace-breadcrumbs';
import { useSmartBack } from '@/components/layout/workspace-navigation';

interface StaffListHeaderProps {
  totalCount: number;
  canInviteStaff: boolean;
  onOpenFilters: () => void;
  onMobileBack?: () => void;
}

export function StaffListHeader({
  totalCount,
  canInviteStaff,
  onOpenFilters,
  onMobileBack,
}: StaffListHeaderProps) {
  const smartBack = useSmartBack('/partner/menu');
  const handleBack = onMobileBack ?? smartBack;

  return (
    <>
      {/* 1. MOBILE TOP HEADER (< md) */}
      <div className="flex md:hidden items-center justify-between pb-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex size-11 -ml-2 items-center justify-center rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
            aria-label="Go back"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <h1 className="text-xl font-bold tracking-tight text-primary">Team members</h1>
        </div>

        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
                aria-label="More options"
              >
                <MoreVertical className="h-5 w-5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={onOpenFilters} className="gap-2 text-xs">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Filters</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {canInviteStaff && (
            <Button
              asChild
              size="sm"
              className="rounded-btn font-semibold text-xs h-8 px-3.5 gap-1 bg-primary text-primary-foreground hover:bg-gray-800"
            >
              <Link href="/partner/team/new">
                <span>Add</span>
                <Plus className="h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* 2. DESKTOP TOP HEADER (≥ md) */}
      <div className="hidden md:flex md:items-end md:justify-between gap-4">
        <div className="space-y-1.5">
          <WorkspaceBreadcrumbs
            items={[{ label: 'Dashboard', href: '/partner/dashboard' }, { label: 'Team members' }]}
          />
          <div className="flex items-center gap-3">
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-primary">
              Team members
            </h1>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-surface-faded px-2 text-xs font-semibold text-muted-foreground border border-border">
              {totalCount}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="rounded-btn text-xs font-medium h-9 px-3 gap-1.5 border-border hover:bg-surface-faded"
              >
                <span>Options</span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={onOpenFilters} className="gap-2 text-xs">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Customise filters</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {canInviteStaff && (
            <Button
              asChild
              className="rounded-btn text-xs font-semibold h-9 px-4 gap-2 bg-primary text-primary-foreground hover:bg-gray-800"
            >
              <Link href="/partner/team/new">
                <Plus className="h-4 w-4" />
                <span>Add team member</span>
              </Link>
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
