'use client';

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@salon/ui';
import {
  ArrowLeft,
  ChevronDown,
  FolderPlus,
  MoreVertical,
  Plus,
  Scissors,
  SlidersHorizontal,
} from 'lucide-react';
import Link from 'next/link';
import { WorkspaceBreadcrumbs } from '@/components/layout/workspace-breadcrumbs';
import { useSmartBack } from '@/components/layout/workspace-navigation';
import { useCapability } from '@/features/rbac';

interface ServicesListHeaderProps {
  totalServices: number;
  onOpenFilters: () => void;
  onOpenAddCategory: () => void;
  onMobileBack?: () => void;
}

export function ServicesListHeader({
  totalServices,
  onOpenFilters,
  onOpenAddCategory,
  onMobileBack,
}: ServicesListHeaderProps) {
  const smartBack = useSmartBack('/partner/menu');
  const { allowed: canCreateService } = useCapability('service.create');

  function handleBack() {
    if (onMobileBack) {
      onMobileBack();
    } else {
      smartBack();
    }
  }

  return (
    <>
      {/* 1. MOBILE TOP HEADER (< md:) */}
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
          <h1 className="text-xl font-bold tracking-tight text-primary">Service menu</h1>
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
              {canCreateService && (
                <DropdownMenuItem onClick={onOpenAddCategory} className="gap-2 text-xs">
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>Add category</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          {canCreateService && (
            <Button
              asChild
              size="sm"
              className="rounded-btn font-semibold text-xs h-8 px-3.5 gap-1 bg-primary text-primary-foreground hover:bg-gray-800"
            >
              <Link href="/partner/services/new">
                <span>Add</span>
                <Plus className="h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* 2. DESKTOP TOP HEADER (≥ md:) */}
      <div className="hidden md:flex md:items-end md:justify-between gap-4">
        <div className="space-y-1.5">
          <WorkspaceBreadcrumbs
            items={[{ label: 'Dashboard', href: '/partner/dashboard' }, { label: 'Service menu' }]}
          />
          <div className="flex items-center gap-3">
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-primary">
              Service menu
            </h1>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-surface-faded px-2 text-xs font-semibold text-muted-foreground border border-border">
              {totalServices}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="rounded-btn text-xs font-medium h-9 px-3 gap-1.5 border-border hover:bg-surface-faded cursor-pointer"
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
              {canCreateService && (
                <DropdownMenuItem onClick={onOpenAddCategory} className="gap-2 text-xs">
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>Add category</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          {canCreateService && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  className="rounded-btn text-xs font-semibold h-9 px-4 gap-2 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add service</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44 p-1.5">
                <DropdownMenuItem asChild>
                  <Link
                    href="/partner/services/new"
                    className="flex w-full items-center gap-2.5 rounded-input px-3 py-2 text-xs font-semibold text-primary hover:bg-surface-faded transition-colors cursor-pointer"
                  >
                    <Scissors className="h-3.5 w-3.5" />
                    <span>Single service</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={onOpenAddCategory}
                  className="flex w-full items-center gap-2.5 rounded-input px-3 py-2 text-xs font-semibold text-primary hover:bg-surface-faded transition-colors cursor-pointer"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>Category</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </>
  );
}
