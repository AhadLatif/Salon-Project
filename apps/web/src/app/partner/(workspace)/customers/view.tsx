'use client';

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
} from '@salon/ui';
import {
  AlertCircle,
  ChevronDown,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  UserPlus,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { WorkspaceBreadcrumbs } from '@/components/layout/workspace-breadcrumbs';
import { WorkspaceBackButton } from '@/components/layout/workspace-navigation';
import { customerAccess } from '@/features/customers/access';
import { CustomerCard } from '@/features/customers/components/customer-card';
import { CustomerDetailDrawer } from '@/features/customers/components/customer-detail-drawer';
import { CustomerEmptyState } from '@/features/customers/components/customer-empty-state';
import { CustomerTable } from '@/features/customers/components/customer-table';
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
  });

  const rawCustomers = data?.customers ?? [];
  const total = data?.meta?.total ?? 0;
  const totalPages = data?.meta?.totalPages ?? 1;

  // Client-side filtering & sorting for marketing consent and sort direction
  const customers = useMemo(() => {
    let list = [...rawCustomers];

    if (filters.marketingOptIn === 'opted_in') {
      list = list.filter((c) => c.marketingOptIn);
    } else if (filters.marketingOptIn === 'opted_out') {
      list = list.filter((c) => !c.marketingOptIn);
    }

    switch (filters.sortBy) {
      case 'name_asc':
        return list.sort((a, b) => a.firstName.localeCompare(b.firstName));
      case 'name_desc':
        return list.sort((a, b) => b.firstName.localeCompare(a.firstName));
      case 'newest':
        return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      case 'oldest':
        return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      default:
        return list;
    }
  }, [rawCustomers, filters]);

  const isFiltered = Boolean(searchTerm.trim() || activeFiltersCount > 0);

  function handleClearFilters() {
    setSearchTerm('');
    setFilters(DEFAULT_CUSTOMER_FILTERS);
    setPage(1);
  }

  return (
    <div className="space-y-6">
      {/* 1. MOBILE TOP HEADER (< md:) */}
      <div className="flex md:hidden items-center justify-between pb-1">
        <div className="flex items-center gap-2">
          <WorkspaceBackButton fallbackHref="/partner/menu" ariaLabel="Go back" />
          <h1 className="text-xl font-bold tracking-tight text-primary">Customers</h1>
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
              <DropdownMenuItem onClick={() => setIsFiltersOpen(true)} className="gap-2 text-xs">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Filters</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {canCreateCustomer && (
            <Button
              asChild
              size="sm"
              className="rounded-btn font-semibold text-xs h-8 px-3.5 gap-1 bg-primary text-primary-foreground hover:bg-gray-800"
            >
              <Link href="/partner/customers/new">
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
            items={[{ label: 'Dashboard', href: '/partner/dashboard' }, { label: 'Customers' }]}
          />
          <div className="flex items-center gap-3">
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-primary">
              Customers
            </h1>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-surface-faded px-2 text-xs font-semibold text-muted-foreground border border-border">
              {total}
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
              <DropdownMenuItem onClick={() => setIsFiltersOpen(true)} className="gap-2 text-xs">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Customise filters</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {canCreateCustomer && (
            <Button
              asChild
              className="rounded-btn text-xs font-semibold h-9 px-4 gap-2 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer"
            >
              <Link href="/partner/customers/new">
                <UserPlus className="h-4 w-4" />
                <span>Add client</span>
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Search & Filters Toolbar (Matching Team Members and Services toolbar pattern) */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="Search by name, email, or phone…"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="pl-9 h-10 text-xs rounded-input bg-surface border-border"
          />
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => setIsFiltersOpen(true)}
          className={`h-10 px-3.5 rounded-btn text-xs font-semibold gap-2 border-border hover:bg-surface-faded cursor-pointer shrink-0 ${
            activeFiltersCount > 0
              ? 'border-primary text-primary bg-surface-faded'
              : 'text-gray-700'
          }`}
          aria-label="Filter clients"
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span className="hidden sm:inline">Filters</span>
          {activeFiltersCount > 0 && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground text-2xs font-bold">
              {activeFiltersCount}
            </span>
          )}
        </Button>
      </div>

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
          onAddClient={canCreateCustomer ? () => router.push('/partner/customers/new') : undefined}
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
              page={page}
              totalPages={totalPages}
              total={total}
              onPageChange={setPage}
              onSelectCustomer={(customer: Customer) => setSelectedCustomerId(customer.id)}
            />
          </div>
        </>
      )}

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
