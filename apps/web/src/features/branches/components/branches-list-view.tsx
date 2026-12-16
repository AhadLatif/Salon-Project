'use client';

import { Button, Input } from '@salon/ui';
import { AlertCircle, Plus, RefreshCw, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { WorkspaceBreadcrumbs } from '@/components/layout/workspace-breadcrumbs';
import s from '@/components/layout/workspace-directory.module.css';
import { WorkspaceBackButton } from '@/components/layout/workspace-navigation';
import { WorkspacePageHeader } from '@/components/layout/workspace-page-header';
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
    <div className={s.page}>
      <WorkspacePageHeader
        context="Workspace"
        title="Locations"
        description="Manage branch addresses, contact details, and opening hours."
        navigation={
          <>
            <div className={s.mobileBack}>
              <WorkspaceBackButton fallbackHref="/partner/menu" ariaLabel="Go back" />
            </div>
            <div className={s.desktopBreadcrumb}>
              <WorkspaceBreadcrumbs
                items={[{ label: 'Dashboard', href: '/partner/dashboard' }, { label: 'Locations' }]}
              />
            </div>
          </>
        }
        actions={
          canCreateBranch && (
            <Button asChild>
              <Link href="/partner/branch/new">
                <Plus size={17} aria-hidden="true" /> Add location
              </Link>
            </Button>
          )
        }
      />
      <section className={s.directory} aria-labelledby="location-directory">
        <div className={s.toolbar}>
          <div>
            <h2 id="location-directory">Location directory</h2>
            <p className={s.count} aria-live="polite">
              {isLoading
                ? 'Loading locations…'
                : isError
                  ? 'Locations couldn’t load'
                  : isFiltered
                    ? `${filteredBranches.length} of ${branches.length} locations`
                    : `${branches.length} ${branches.length === 1 ? 'location' : 'locations'}`}
            </p>
          </div>
          <search aria-label="Filter locations" className={s.search}>
            <div className={s.field}>
              <Search
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
              />
              <Input
                type="search"
                aria-label="Search locations"
                placeholder="Search name, city, or phone"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
          </search>
        </div>
        <div className={s.results}>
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
                    onEdit={
                      canUpdateBranch ? (b) => router.push(`/partner/branch/${b.id}`) : undefined
                    }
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
        </div>
      </section>

      {/* Keep location details outside the list panel. */}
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
