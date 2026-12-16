'use client';

import { Button, Input } from '@salon/ui';
import { AlertCircle, RefreshCw, Search, SlidersHorizontal, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { WorkspaceBreadcrumbs } from '@/components/layout/workspace-breadcrumbs';
import directory from '@/components/layout/workspace-directory.module.css';
import { WorkspaceBackButton } from '@/components/layout/workspace-navigation';
import { WorkspacePageHeader } from '@/components/layout/workspace-page-header';
import { customerAccess } from '@/features/customers/access';
import { CustomerCard } from '@/features/customers/components/customer-card';
import { CustomerDetailDrawer } from '@/features/customers/components/customer-detail-drawer';
import { CustomerEmptyState } from '@/features/customers/components/customer-empty-state';
import { CustomerPagination, CustomerTable } from '@/features/customers/components/customer-table';
import {
  type CustomerFilterState,
  CustomersFiltersSheet,
  DEFAULT_CUSTOMER_FILTERS,
} from '@/features/customers/components/customers-filters-sheet';
import { useCustomers } from '@/features/customers/hooks';
import type { Customer } from '@/features/customers/types';
import { useCapability } from '@/features/rbac';

export function CustomersView() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState<CustomerFilterState>(DEFAULT_CUSTOMER_FILTERS);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const { allowed: canCreateCustomer } = useCapability(customerAccess.create);

  // Active filters count badge
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.sortBy !== 'name_asc') count += 1;
    if (filters.status !== 'all') count += 1;
    if (filters.marketingOptIn !== 'all') count += 1;
    if (filters.tagId) count += 1;
    return count;
  }, [filters]);

  const { data, isLoading, isError, error, refetch } = useCustomers({
    page,
    limit: 20,
    search: searchTerm.trim() || undefined,
    status: filters.status,
    tagId: filters.tagId,
    marketingOptIn:
      filters.marketingOptIn === 'all' ? undefined : filters.marketingOptIn === 'opted_in',
    sortBy: filters.sortBy,
  });

  const customers = data?.customers ?? [];
  const total = data?.meta?.total ?? 0;
  const totalPages = data?.meta?.totalPages ?? 1;

  const isFiltered = Boolean(searchTerm.trim() || activeFiltersCount > 0);

  function handleClearFilters() {
    setSearchTerm('');
    setFilters(DEFAULT_CUSTOMER_FILTERS);
    setPage(1);
  }

  return (
    <div className={directory.page}>
      <WorkspacePageHeader
        context="Workspace"
        title="Clients"
        description="Find client profiles and open their contact details and visit records."
        navigation={
          <>
            <div className={directory.mobileBack}>
              <WorkspaceBackButton fallbackHref="/partner/menu" ariaLabel="Go back" />
            </div>
            <div className={directory.desktopBreadcrumb}>
              <WorkspaceBreadcrumbs
                items={[{ label: 'Dashboard', href: '/partner/dashboard' }, { label: 'Clients' }]}
              />
            </div>
          </>
        }
        actions={
          canCreateCustomer && (
            <Button asChild>
              <Link href="/partner/customers/new">
                <UserPlus size={17} aria-hidden="true" /> Add client
              </Link>
            </Button>
          )
        }
      />

      <section className={directory.directory} aria-labelledby="client-directory">
        <div className={directory.toolbar}>
          <div>
            <h2 id="client-directory">Client directory</h2>
            <p className={directory.count} aria-live="polite">
              {isLoading
                ? 'Loading clients…'
                : isError
                  ? 'Clients couldn’t load'
                  : `${total} ${total === 1 ? 'client' : 'clients'}${isFiltered ? ' matching' : ''}`}
            </p>
          </div>
          <search aria-label="Find clients" className={directory.search}>
            <div className={directory.field}>
              <Search
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
              />
              <Input
                type="search"
                aria-label="Search clients"
                placeholder="Search name, email, or phone"
                value={searchTerm}
                onChange={(event) => {
                  setSearchTerm(event.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsFiltersOpen(true)}
              aria-label="Filter clients"
            >
              <SlidersHorizontal size={16} aria-hidden="true" /> Filters
              {activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}
            </Button>
            {isFiltered && (
              <Button type="button" variant="ghost" onClick={handleClearFilters}>
                Clear
              </Button>
            )}
          </search>
        </div>
        <div className={directory.results}>
          {/* Error state */}
          {isError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-card border border-danger/30 bg-danger-subtle p-4 text-xs text-danger animate-step-enter"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-5 w-5 shrink-0 text-danger" />
                <span>
                  {error instanceof Error ? error.message : 'Failed to load customer records.'}
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                className="border-danger/30 text-danger hover:bg-danger-subtle gap-1.5 shrink-0 rounded-btn cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          )}

          {/* Content Area */}
          {!isLoading && !isError && customers.length === 0 ? (
            <CustomerEmptyState
              isFiltered={isFiltered}
              onAddClient={
                canCreateCustomer ? () => router.push('/partner/customers/new') : undefined
              }
              onClearFilters={handleClearFilters}
            />
          ) : (
            <>
              {/* MOBILE VIEW (< md:): Stacked Cards matching Team Members */}
              <div className="md:hidden space-y-2.5">
                {isLoading
                  ? [...Array(4)].map((_, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: skeleton loading
                      <div key={i} className="h-20 bg-gray-100 rounded-card animate-pulse" />
                    ))
                  : customers.map((customer) => (
                      <CustomerCard
                        key={customer.id}
                        customer={customer}
                        onSelect={(c) => setSelectedCustomerId(c.id)}
                      />
                    ))}
              </div>

              {/* DESKTOP VIEW (≥ md:): Structured Table */}
              <div className="hidden md:block">
                <CustomerTable
                  customers={customers}
                  isLoading={isLoading}
                  onSelectCustomer={(customer: Customer) => setSelectedCustomerId(customer.id)}
                />
              </div>
              {!isLoading && !isError && (
                <CustomerPagination
                  count={customers.length}
                  page={page}
                  totalPages={totalPages}
                  total={total}
                  onPageChange={setPage}
                />
              )}
            </>
          )}
        </div>
      </section>

      {/* Filters Side Sheet (Identical to Team Members Filters) */}
      <CustomersFiltersSheet
        isOpen={isFiltersOpen}
        onClose={() => setIsFiltersOpen(false)}
        filters={filters}
        onApplyFilters={(newFilters) => {
          setFilters(newFilters);
          setPage(1);
        }}
        onResetFilters={handleClearFilters}
      />

      {/* Customer Details Side Drawer (Identical to Team Member Details Drawer) */}
      <CustomerDetailDrawer
        customerId={selectedCustomerId}
        isOpen={Boolean(selectedCustomerId)}
        onClose={() => setSelectedCustomerId(null)}
        onEdit={(id) => router.push(`/partner/customers/${id}`)}
      />
    </div>
  );
}
