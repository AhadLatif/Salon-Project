'use client';

import { Button, Input } from '@salon/ui';
import { AlertCircle, Plus, RefreshCw, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { WorkspaceBreadcrumbs } from '@/components/layout/workspace-breadcrumbs';
import { WorkspaceBackButton } from '@/components/layout/workspace-navigation';
import { useCapability } from '@/features/rbac';
import { branchAccess } from '../access';
import { useBranches } from '../hooks';
import type { Branch } from '../types';
import { BranchCard } from './branch-card';
import { BranchDetailDrawer } from './branch-detail-drawer';
import { BranchEmptyState } from './branch-empty-state';
import { BranchTable } from './branch-table';

export function BranchesListView() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  const { allowed: canCreateBranch } = useCapability(branchAccess.create);
  const { allowed: canUpdateBranch } = useCapability(branchAccess.editBasics);
  const { data: branches = [], isLoading, isError, error, refetch } = useBranches();

  // Filter branches by search keyword
  const filteredBranches = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return branches;

    return branches.filter((b) => {
      const matchName = b.name.toLowerCase().includes(term);
      const matchCity = b.city.toLowerCase().includes(term);
      const matchCountry = b.countryCode.toLowerCase().includes(term);
      const matchPhone = b.phoneNumber?.toLowerCase().includes(term);
      return matchName || matchCity || matchCountry || Boolean(matchPhone);
    });
  }, [branches, searchTerm]);

  function handleSelectBranch(branch: Branch) {
    setSelectedBranchId(branch.id);
  }

  function handleClearSearch() {
    setSearchTerm('');
  }

  const isFiltered = Boolean(searchTerm.trim());

  return (
    <div className="space-y-6">
      {/* 1. MOBILE TOP HEADER (< md:) matching Team & Customers */}
      <div className="flex md:hidden items-center justify-between pb-1">
        <div className="flex items-center gap-2">
          <WorkspaceBackButton fallbackHref="/partner/menu" ariaLabel="Go back" />
          <h1 className="text-xl font-bold tracking-tight text-primary">Locations</h1>
        </div>

        <div className="flex items-center gap-2">
          {canCreateBranch && (
            <Button
              asChild
              size="sm"
              className="rounded-btn font-semibold text-xs h-8 px-3.5 gap-1 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer"
            >
              <Link href="/partner/branch/new">
                <span>Add</span>
                <Plus className="h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* 2. DESKTOP & TABLET TOP HEADER (≥ md:) matching Team & Customers */}
      <div className="hidden md:flex md:items-end md:justify-between gap-4">
        <div className="space-y-1.5">
          <WorkspaceBreadcrumbs
            items={[{ label: 'Dashboard', href: '/partner/dashboard' }, { label: 'Locations' }]}
          />
          <div className="flex items-center gap-3">
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-primary">
              Locations
            </h1>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-surface-faded px-2 text-xs font-semibold text-muted-foreground border border-border">
              {filteredBranches.length}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {canCreateBranch && (
            <Button
              asChild
              className="rounded-btn text-xs font-semibold h-9 px-4 gap-2 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer"
            >
              <Link href="/partner/branch/new">
                <Plus className="h-4 w-4" />
                <span>Add location</span>
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* 3. SEARCH TOOLBAR */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="Search locations by name, city, or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-10 text-xs rounded-input bg-surface border-border"
          />
        </div>
      </div>

      {/* 4. CONTENT / LISTING */}
      {isError ? (
        <div className="flex flex-col items-center justify-center rounded-card border border-border bg-surface p-8 text-center space-y-3">
          <AlertCircle className="h-8 w-8 text-danger" />
          <p className="text-xs font-medium text-danger">
            {error instanceof Error ? error.message : 'Failed to load locations'}
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => refetch()}
            className="rounded-btn text-xs gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </Button>
        </div>
      ) : !isLoading && filteredBranches.length === 0 ? (
        <BranchEmptyState
          isFiltered={isFiltered}
          onAddBranch={canCreateBranch ? () => router.push('/partner/branch/new') : undefined}
          onClearFilters={handleClearSearch}
        />
      ) : (
        <>
          {/* Mobile view (< md): Stacked Cards */}
          <div className="md:hidden space-y-2.5">
            {filteredBranches.map((branch) => (
              <BranchCard
                key={branch.id}
                branch={branch}
                onSelect={handleSelectBranch}
                onEdit={canUpdateBranch ? (b) => router.push(`/partner/branch/${b.id}`) : undefined}
              />
            ))}
          </div>

          {/* Desktop & Tablet view (≥ md): Table */}
          <div className="hidden md:block">
            <BranchTable
              branches={filteredBranches}
              isLoading={isLoading}
              onSelect={handleSelectBranch}
            />
          </div>
        </>
      )}

      {/* 5. SLIDE-OVER DETAIL DRAWER */}
      <BranchDetailDrawer
        branchId={selectedBranchId}
        isOpen={Boolean(selectedBranchId)}
        onClose={() => setSelectedBranchId(null)}
        onEdit={(branchId) => {
          setSelectedBranchId(null);
          router.push(`/partner/branch/${branchId}`);
        }}
      />
    </div>
  );
}
