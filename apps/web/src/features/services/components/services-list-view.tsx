'use client';

import { Button } from '@salon/ui';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmActionDialog } from '@/components/layout/confirm-action-dialog';
import { useActiveBusiness } from '@/features/business/context';
import { useDeleteService, useServiceCategories, useServices } from '../hooks';
import type { Service, ServiceCategory } from '../types';
import { AddCategoryModal } from './add-category-modal';
import { ServiceCard } from './service-card';
import { ServiceCategoriesRail } from './service-categories-rail';
import { ServiceDetailDrawer } from './service-detail-drawer';
import { ServicesEmptyState } from './services-empty-state';
import {
  DEFAULT_SERVICE_FILTERS,
  type ServiceFilterState,
  ServicesFiltersSheet,
} from './services-filters-sheet';
import { ServicesListHeader } from './services-list-header';
import { ServicesToolbar } from './services-toolbar';

function parsePriceCents(price: string): number {
  const [whole = '0', fraction = '0'] = price.split('.');
  const padded = `${fraction}00`.slice(0, 2);
  return parseInt(whole, 10) * 100 + parseInt(padded, 10);
}

export function ServicesListView() {
  const router = useRouter();
  const { activeBusiness } = useActiveBusiness();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [filters, setFilters] = useState<ServiceFilterState>(DEFAULT_SERVICE_FILTERS);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [serviceToDelete, setServiceToDelete] = useState<Service | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Queries & Mutations
  const {
    data: categories = [],
    isLoading: isLoadingCategories,
    isError: isCategoriesError,
    refetch: refetchCategories,
  } = useServiceCategories();

  const {
    data: allServices = [],
    isLoading: isLoadingServices,
    isError: isServicesError,
    refetch: refetchServices,
  } = useServices();

  const deleteServiceMutation = useDeleteService();

  // Active filters count badge
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.sortBy !== 'name_asc') count += 1;
    if (filters.categoryIds.length > 0) count += filters.categoryIds.length;
    if (filters.bookableOnly) count += 1;
    return count;
  }, [filters]);

  // Category counts computed from ALL services
  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of allServices) {
      map[s.categoryId] = (map[s.categoryId] || 0) + 1;
    }
    return map;
  }, [allServices]);

  const deferredSearch = useDeferredValue(searchQuery);

  // Filtered & sorted services
  const filteredServices = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const list = allServices.filter((s) => {
      if (selectedCategoryId !== 'all' && s.categoryId !== selectedCategoryId) return false;
      if (filters.categoryIds.length > 0 && !filters.categoryIds.includes(s.categoryId))
        return false;
      if (filters.bookableOnly && !s.isBookable) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.description?.toLowerCase().includes(q);
    });

    switch (filters.sortBy) {
      case 'name_asc':
        return [...list].sort((a, b) => a.name.localeCompare(b.name));
      case 'name_desc':
        return [...list].sort((a, b) => b.name.localeCompare(a.name));
      case 'price_asc':
        return [...list].sort(
          (a, b) => parsePriceCents(a.defaultPrice) - parsePriceCents(b.defaultPrice),
        );
      case 'price_desc':
        return [...list].sort(
          (a, b) => parsePriceCents(b.defaultPrice) - parsePriceCents(a.defaultPrice),
        );
      case 'duration_asc':
        return [...list].sort((a, b) => a.defaultDurationMinutes - b.defaultDurationMinutes);
      case 'duration_desc':
        return [...list].sort((a, b) => b.defaultDurationMinutes - a.defaultDurationMinutes);
      default:
        return list;
    }
  }, [allServices, selectedCategoryId, deferredSearch, filters]);

  // Group services by category
  const groupedServices = useMemo(() => {
    if (selectedCategoryId !== 'all') {
      const cat = categories.find((c) => c.id === selectedCategoryId);
      const catServices = filteredServices.filter((s) => s.categoryId === selectedCategoryId);
      return [
        {
          category: cat || { id: selectedCategoryId, name: 'Services', description: null },
          services: catServices,
        },
      ];
    }

    const groups: { category: ServiceCategory; services: Service[] }[] = [];
    const categorizedServiceIds = new Set<string>();

    for (const cat of categories) {
      const catServices = filteredServices.filter((s) => s.categoryId === cat.id);
      if (catServices.length > 0) {
        groups.push({ category: cat, services: catServices });
        for (const s of catServices) categorizedServiceIds.add(s.id);
      }
    }

    const uncategorized = filteredServices.filter((s) => !categorizedServiceIds.has(s.id));
    if (uncategorized.length > 0) {
      groups.push({
        category: {
          id: 'uncategorized',
          businessId: activeBusiness?.id || '',
          name: 'General Treatments',
          description: null,
          displayOrder: 999,
          isActive: true,
          createdAt: '',
          updatedAt: '',
        },
        services: uncategorized,
      });
    }

    return groups;
  }, [categories, filteredServices, selectedCategoryId, activeBusiness?.id]);

  const confirmDelete = async () => {
    if (!serviceToDelete) return;
    setDeleteError(null);
    try {
      await deleteServiceMutation.mutateAsync(serviceToDelete.id);
      toast.success(`Service "${serviceToDelete.name}" deactivated`);
      setServiceToDelete(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to deactivate service');
    }
  };

  if (isCategoriesError || isServicesError) {
    return (
      <div className="rounded-card border border-danger/30 bg-surface p-8 shadow-sm text-center space-y-3">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-danger-subtle text-danger">
          <AlertCircle className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-primary">Unable to load services</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Something went wrong while fetching your service catalog.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            refetchCategories();
            refetchServices();
          }}
          className="rounded-btn text-xs font-semibold px-4 h-9 gap-1.5 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Try again</span>
        </Button>
      </div>
    );
  }

  const isLoading = isLoadingCategories || isLoadingServices;

  return (
    <div className="space-y-6 pb-16">
      {/* 1. Top Header Bar (Mobile < md & Desktop ≥ md) */}
      <ServicesListHeader
        totalServices={allServices.length}
        isLoading={isLoading}
        onOpenAddCategory={() => setIsCategoryModalOpen(true)}
      />

      {/* 2. Search & Filters Toolbar */}
      <ServicesToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenFilters={() => setIsFiltersOpen(true)}
        activeFiltersCount={activeFiltersCount}
      />

      {/* 3. Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Categories Sidebar / Mobile Pill Rail */}
        <ServiceCategoriesRail
          categories={categories}
          totalServicesCount={allServices.length}
          categoryCounts={categoryCounts}
          selectedCategoryId={selectedCategoryId}
          onSelectCategory={setSelectedCategoryId}
          onOpenAddCategory={() => setIsCategoryModalOpen(true)}
        />

        {/* Right Column: Service Offerings List */}
        <div className="lg:col-span-8 xl:col-span-9 min-w-0 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-primary">Services</h2>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {isLoading
                ? 'Loading services…'
                : `${filteredServices.length} of ${allServices.length} shown`}
            </p>
          </div>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-24 rounded-card border border-border bg-surface-faded/50 animate-pulse"
                />
              ))}
            </div>
          ) : filteredServices.length === 0 ? (
            <ServicesEmptyState
              allServicesCount={allServices.length}
              searchQuery={searchQuery}
              onResetFilters={() => {
                setSearchQuery('');
                setSelectedCategoryId('all');
                setFilters(DEFAULT_SERVICE_FILTERS);
              }}
            />
          ) : (
            groupedServices.map(({ category, services: catServices }) => (
              <div key={category.id} className="space-y-3">
                <div className="flex items-center justify-between pb-1 border-b border-border/40">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-primary">{category.name}</h2>
                    <span className="text-2xs font-medium text-muted-foreground">
                      ({catServices.length})
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {catServices.map((service) => (
                    <ServiceCard
                      key={service.id}
                      service={service}
                      onSelect={(s) => setSelectedServiceId(s.id)}
                      onDelete={(s) => {
                        setDeleteError(null);
                        setServiceToDelete(s);
                      }}
                    />
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 4. Filters Side Sheet */}
      <ServicesFiltersSheet
        isOpen={isFiltersOpen}
        onClose={() => setIsFiltersOpen(false)}
        categories={categories}
        filters={filters}
        onApplyFilters={setFilters}
        onResetFilters={() => setFilters(DEFAULT_SERVICE_FILTERS)}
      />

      {/* 5. Service Details Side Drawer */}
      <ServiceDetailDrawer
        serviceId={selectedServiceId}
        isOpen={Boolean(selectedServiceId)}
        onClose={() => setSelectedServiceId(null)}
        onEdit={(id) => router.push(`/partner/services/${id}`)}
      />

      {/* 6. Add Category Modal */}
      <AddCategoryModal
        open={isCategoryModalOpen}
        onOpenChange={setIsCategoryModalOpen}
        onCreated={(newCatId) => setSelectedCategoryId(newCatId)}
      />

      {/* 7. Deactivate Service Confirmation Dialog */}
      <ConfirmActionDialog
        open={Boolean(serviceToDelete)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteError(null);
            setServiceToDelete(null);
          }
        }}
        title={`Deactivate ${serviceToDelete?.name || 'this service'}?`}
        description="Deactivating removes this service from your active booking menu and online channels. Historical appointment records remain intact."
        confirmLabel="Deactivate service"
        pendingLabel="Deactivating…"
        isPending={deleteServiceMutation.isPending}
        errorMessage={deleteError}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
