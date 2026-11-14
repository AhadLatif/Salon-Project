'use client';

import { Button, Checkbox, Input } from '@salon/ui';
import {
  AlertCircle,
  CheckSquare,
  Clock,
  MinusSquare,
  RefreshCw,
  Scissors,
  Search,
  Square,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useServiceCategories, useServices } from '@/features/services/hooks';
import type { Service } from '@/features/services/types';
import { Money } from '@/lib/money';

interface StaffServicesPanelProps {
  selectedIds: Set<string>;
  onChangeSelectedIds: (next: Set<string>) => void;
}

export function StaffServicesPanel({ selectedIds, onChangeSelectedIds }: StaffServicesPanelProps) {
  const [searchTerm, setSearchTerm] = useState('');

  const {
    data: services = [],
    isLoading: isLoadingServices,
    isError: isServicesError,
    error: servicesError,
    refetch: refetchServices,
  } = useServices();

  const { data: categories = [], isLoading: isLoadingCategories } = useServiceCategories();

  // Filter services by search term
  const filteredServices = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return services;
    return services.filter(
      (s) => s.name.toLowerCase().includes(term) || s.description?.toLowerCase().includes(term),
    );
  }, [services, searchTerm]);

  // Group services by category
  const categoryGroups = useMemo(() => {
    const groups: Record<string, { categoryName: string; services: Service[] }> = {};

    for (const service of filteredServices) {
      const catId = service.categoryId || 'uncategorized';
      if (!groups[catId]) {
        const cat = categories.find((c) => c.id === catId);
        groups[catId] = {
          categoryName: cat?.name || 'General Services',
          services: [],
        };
      }
      groups[catId].services.push(service);
    }

    return Object.entries(groups);
  }, [filteredServices, categories]);

  const allVisibleIds = useMemo(() => filteredServices.map((s) => s.id), [filteredServices]);
  const allSelected = allVisibleIds.length > 0 && allVisibleIds.every((id) => selectedIds.has(id));
  const someSelected = allVisibleIds.some((id) => selectedIds.has(id)) && !allSelected;

  function toggleAll() {
    const next = new Set(selectedIds);
    if (allSelected) {
      for (const id of allVisibleIds) next.delete(id);
    } else {
      for (const id of allVisibleIds) next.add(id);
    }
    onChangeSelectedIds(next);
  }

  function toggleCategory(categoryServices: Service[]) {
    const catIds = categoryServices.map((s) => s.id);
    const catAllSelected = catIds.every((id) => selectedIds.has(id));
    const next = new Set(selectedIds);

    if (catAllSelected) {
      for (const id of catIds) next.delete(id);
    } else {
      for (const id of catIds) next.add(id);
    }
    onChangeSelectedIds(next);
  }

  function toggleService(serviceId: string) {
    const next = new Set(selectedIds);
    if (next.has(serviceId)) {
      next.delete(serviceId);
    } else {
      next.add(serviceId);
    }
    onChangeSelectedIds(next);
  }

  const isLoading = isLoadingServices || isLoadingCategories;

  return (
    <div className="space-y-8">
      {/* Header and Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
        <div>
          <h2 className="text-xl font-bold text-primary flex items-center gap-2.5">
            <Scissors className="h-5 w-5" />
            <span>Assigned Services</span>
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Select the services this team member is qualified to provide.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold px-3 py-1 rounded-pill bg-surface-faded border border-border text-primary">
            {selectedIds.size} of {services.length} selected
          </span>
        </div>
      </div>

      {/* Search and Bulk Toggle Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="Search treatments and services…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 h-11 text-sm rounded-input"
          />
        </div>

        {allVisibleIds.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleAll}
            className="text-sm font-semibold text-primary gap-2 h-11 px-4 rounded-btn self-start sm:self-auto border-border hover:bg-surface-faded"
          >
            {allSelected ? (
              <CheckSquare className="h-4 w-4 text-primary" />
            ) : someSelected ? (
              <MinusSquare className="h-4 w-4 text-primary" />
            ) : (
              <Square className="h-4 w-4 text-muted-foreground" />
            )}
            <span>{allSelected ? 'Deselect all' : 'Select all'}</span>
          </Button>
        )}
      </div>

      {/* Error state */}
      {isServicesError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 p-4 rounded-card bg-danger-subtle border border-danger/30 text-sm text-danger"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-danger" />
            <span>
              {servicesError instanceof Error ? servicesError.message : 'Failed to load services.'}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetchServices()}
            className="border-danger/30 text-danger hover:bg-danger-subtle rounded-btn text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1" />
            Retry
          </Button>
        </div>
      )}

      {/* Content list */}
      {isLoading ? (
        <div className="space-y-6">
          {[...Array(3)].map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: loading skeleton
            <div key={i} className="h-28 bg-surface-faded rounded-card animate-pulse" />
          ))}
        </div>
      ) : services.length === 0 ? (
        <div className="p-12 text-center rounded-card border border-dashed border-border text-sm text-muted-foreground">
          No services have been created in your catalog yet.
        </div>
      ) : categoryGroups.length === 0 ? (
        <div className="p-12 text-center rounded-card border border-dashed border-border text-sm text-muted-foreground">
          No services match your search term &ldquo;{searchTerm}&rdquo;.
        </div>
      ) : (
        <div className="space-y-8">
          {categoryGroups.map(([catId, { categoryName, services: catServices }]) => {
            const catSelectedCount = catServices.filter((s) => selectedIds.has(s.id)).length;
            const isCatAll = catSelectedCount === catServices.length;

            return (
              <div key={catId} className="space-y-3">
                {/* Distinct Category Header Bar */}
                <div className="flex items-center justify-between px-4 py-3 bg-surface-faded/50 rounded-input border border-border">
                  <div className="flex items-center gap-2.5">
                    <Scissors className="h-4 w-4 text-muted-foreground" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-primary">
                      {categoryName}
                    </h3>
                    <span className="text-xs font-medium px-2 py-0.5 rounded-pill bg-surface border border-border text-muted-foreground">
                      {catSelectedCount} of {catServices.length}
                    </span>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleCategory(catServices)}
                    className="rounded-btn text-xs font-medium h-7 px-2.5 text-muted-foreground hover:text-primary hover:bg-surface"
                  >
                    <span>{isCatAll ? 'Deselect category' : 'Select category'}</span>
                  </Button>
                </div>

                {/* Service Items List */}
                <div className="space-y-2.5 pl-0 sm:pl-2">
                  {catServices.map((service) => {
                    const isChecked = selectedIds.has(service.id);
                    return (
                      <label
                        key={service.id}
                        htmlFor={`staff-svc-${service.id}`}
                        className={`flex items-center justify-between p-4 rounded-card border transition-[border-color,background-color,box-shadow,transform] duration-150 cursor-pointer select-none active:scale-[0.99] ${
                          isChecked
                            ? 'border-primary/50 bg-surface-faded/20 shadow-sm'
                            : 'border-border bg-surface hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <Checkbox
                            id={`staff-svc-${service.id}`}
                            checked={isChecked}
                            onCheckedChange={() => toggleService(service.id)}
                            aria-label={`Assign service ${service.name}`}
                          />
                          <div className="min-w-0">
                            <p
                              className={`text-base font-semibold truncate ${
                                isChecked ? 'text-primary font-bold' : 'text-gray-800'
                              }`}
                            >
                              {service.name}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              {service.defaultDurationMinutes && (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground bg-surface-faded px-2 py-0.5 rounded-pill border border-border/60">
                                  <Clock className="h-3 w-3" />
                                  <span>{service.defaultDurationMinutes} min</span>
                                </span>
                              )}
                              {service.description && (
                                <span className="text-xs text-muted-foreground truncate hidden md:inline">
                                  {service.description}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right pl-4 shrink-0">
                          <Money
                            value={service.defaultPrice}
                            className="text-base font-bold text-primary font-mono"
                          />
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
