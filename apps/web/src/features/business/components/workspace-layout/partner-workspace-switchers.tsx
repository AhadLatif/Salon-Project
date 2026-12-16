'use client';

import {
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@salon/ui';
import { Building2, Check, ChevronDown, Plus, Store } from 'lucide-react';
import Link from 'next/link';
import { useActiveBusiness } from '@/features/business/context';

export const NEW_BUSINESS_ONBOARDING_HREF = '/partner/onboarding?mode=new';

export interface PartnerWorkspaceSwitchersProps {
  /** 'topbar' for compact desktop header bar, 'mobile-header' for 44px touch targets. */
  density?: 'topbar' | 'mobile-header';
}

/**
 * Canonical workspace and active branch switcher shared across desktop topbar and mobile menu header.
 * Hosts the single workspace-level "Add new business" entry (`/partner/onboarding?mode=new`).
 */
export function PartnerWorkspaceSwitchers({ density = 'topbar' }: PartnerWorkspaceSwitchersProps) {
  const {
    activeBusiness,
    businesses = [],
    setActiveBusiness,
    activeBranch,
    branches = [],
    setActiveBranch,
  } = useActiveBusiness();

  const isMobileDensity = density === 'mobile-header';

  return (
    <div data-partner-switchers className="flex min-w-0 flex-wrap items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Switch business workspace"
            data-partner-switcher="workspace"
            className={cn(
              'inline-flex items-center gap-1.5 font-bold tracking-tight text-primary transition-colors duration-150 cursor-pointer',
              isMobileDensity
                ? 'min-h-11 max-w-48 rounded-pill border border-gray-200/80 bg-surface px-3.5 py-2 text-xs shadow-sm hover:bg-surface-faded'
                : 'rounded-btn px-2.5 py-1 text-sm font-black hover:bg-surface-faded',
            )}
          >
            <Building2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="max-w-44 truncate">{activeBusiness?.name || 'Salon Workspace'}</span>
            <ChevronDown
              className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <div className="px-3 py-1.5 text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            Workspaces ({businesses.length})
          </div>
          {businesses.map((biz) => {
            const isCurrent = biz.id === activeBusiness?.id;
            return (
              <DropdownMenuItem
                key={biz.id}
                onSelect={() => setActiveBusiness(biz)}
                className="flex items-center justify-between text-xs cursor-pointer"
              >
                <div className="min-w-0 mr-2">
                  <p className="font-semibold text-primary truncate">{biz.name}</p>
                  {biz.slug ? (
                    <p className="text-2xs text-muted-foreground truncate">@{biz.slug}</p>
                  ) : null}
                </div>
                {isCurrent ? (
                  <Check className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
                ) : null}
              </DropdownMenuItem>
            );
          })}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild className="cursor-pointer">
            <Link
              href={NEW_BUSINESS_ONBOARDING_HREF}
              className="flex items-center gap-2 text-xs font-semibold text-primary"
            >
              <Plus className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
              <span>Add new business</span>
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {branches.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Switch active branch location"
              data-partner-switcher="location"
              className={cn(
                'inline-flex items-center gap-1.5 border border-border text-xs font-semibold text-primary transition-colors duration-150 cursor-pointer',
                isMobileDensity
                  ? 'min-h-11 max-w-44 rounded-pill bg-surface px-3.5 py-2 shadow-sm hover:bg-surface-faded'
                  : 'rounded-btn bg-surface-faded px-2.5 py-1 hover:bg-gray-100',
              )}
            >
              <Store className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="max-w-36 truncate">{activeBranch?.name || 'Select Location'}</span>
              <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <div className="px-3 py-1.5 text-2xs font-bold uppercase tracking-wider text-muted-foreground">
              Locations ({branches.length})
            </div>
            {branches.map((branch) => (
              <DropdownMenuItem
                key={branch.id}
                onSelect={() => setActiveBranch(branch)}
                className="flex items-center justify-between text-xs cursor-pointer"
              >
                <div className="min-w-0 mr-2">
                  <p className="font-semibold truncate">{branch.name}</p>
                  {branch.city || branch.countryCode ? (
                    <p className="text-2xs text-muted-foreground truncate">
                      {[branch.city, branch.countryCode].filter(Boolean).join(', ')}
                    </p>
                  ) : null}
                </div>
                {branch.id === activeBranch?.id ? (
                  <Check className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
                ) : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
