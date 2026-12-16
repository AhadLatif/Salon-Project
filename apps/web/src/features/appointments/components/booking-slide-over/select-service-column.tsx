'use client';

import { Input } from '@salon/ui';
import { ArrowLeft, Search, UserPlus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useServiceCategories } from '@/features/services/hooks';
import type { CalendarService } from '../../types';
import { formatAppointmentMoney } from '../../utils/appointment-money';
import type { SelectedClient } from './types';
import { getClientContactDisplay } from './types';

const UUID_PREFIX_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-/i;

export function resolveServiceCategoryLabel(
  service: CalendarService,
  categoryMap: ReadonlyMap<string, string>,
): string {
  const fromDto = service.categoryName?.trim();
  if (fromDto && !UUID_PREFIX_REGEX.test(fromDto)) {
    return fromDto;
  }

  if (service.categoryId) {
    const mapped = categoryMap.get(service.categoryId)?.trim();
    if (mapped && !UUID_PREFIX_REGEX.test(mapped)) {
      return mapped;
    }
    if (!UUID_PREFIX_REGEX.test(service.categoryId.trim())) {
      return service.categoryId.trim();
    }
  }

  return 'General';
}

interface SelectServiceColumnProps {
  services: CalendarService[];
  currency?: string;
  selectedClient: SelectedClient | null;
  onSelectService: (service: CalendarService) => void;
  onOpenClientColumn?: () => void;
  onBack?: () => void;
  onClose: () => void;
  isDualColumn?: boolean;
}

export function SelectServiceColumn({
  services,
  currency,
  selectedClient,
  onSelectService,
  onOpenClientColumn,
  onBack,
  onClose,
  isDualColumn = false,
}: SelectServiceColumnProps) {
  const [search, setSearch] = useState('');
  const { data: serviceCategories, isError: isCategoriesError } = useServiceCategories();

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    if (isCategoriesError || !serviceCategories) return map;
    for (const cat of serviceCategories) {
      if (cat.id && cat.name) {
        map.set(cat.id, cat.name);
      }
    }
    return map;
  }, [serviceCategories, isCategoriesError]);

  // Filter services by search
  const filteredServices = useMemo(() => {
    let list = services;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((s) => s.name.toLowerCase().includes(q));
    }
    return list;
  }, [services, search]);

  // Group services by human-readable category name (never raw UUID)
  const groupedServices = useMemo(() => {
    const groups: Record<string, CalendarService[]> = {};
    for (const s of filteredServices) {
      const cat = resolveServiceCategoryLabel(s, categoryMap);
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(s);
    }
    return groups;
  }, [filteredServices, categoryMap]);

  const categories = useMemo(() => {
    return Object.keys(groupedServices);
  }, [groupedServices]);

  const formatDuration = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0 && m > 0) return `${h}h ${m}min`;
    if (h > 0) return `${h}h`;
    return `${m}min`;
  };

  return (
    <div
      data-partner-service-picker
      className="flex flex-col h-full w-full flex-1 bg-surface min-w-0 select-none"
    >
      {/* 1. Add Client Section matching Fresha Image 3 */}
      {!isDualColumn && (
        <div className="p-4 border-b border-border bg-surface">
          {selectedClient ? (
            <div className="flex items-center justify-between p-3 rounded-card border border-border bg-surface-faded/50 shadow-sm">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary text-sm font-bold shrink-0">
                  {selectedClient.firstName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h4 className="truncate text-sm font-bold text-primary">
                    {selectedClient.firstName} {selectedClient.lastName || ''}
                  </h4>
                  <p className="truncate text-xs text-muted-foreground">
                    {getClientContactDisplay(selectedClient)}
                  </p>
                </div>
              </div>
              {onOpenClientColumn && (
                <button
                  type="button"
                  onClick={onOpenClientColumn}
                  className="rounded-btn text-xs font-semibold px-2.5 py-1 text-primary hover:bg-surface-faded cursor-pointer"
                >
                  Change
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenClientColumn}
              className="w-full flex items-center gap-3.5 p-3 rounded-card border border-border bg-surface hover:bg-surface-faded transition-colors text-left cursor-pointer group"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors shrink-0">
                <UserPlus className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-primary">Add client</h4>
                <p className="text-xs text-muted-foreground">Or leave empty for walk-ins</p>
              </div>
            </button>
          )}
        </div>
      )}

      {/* 2. Select a service Header & Search Input */}
      <div className="p-4 space-y-3 border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="p-1 -ml-1 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
                aria-label="Back to appointment summary"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h3 className="text-lg font-extrabold tracking-tight text-primary">
              {onBack ? 'Add a service' : 'Select a service'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="md:hidden p-1 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by service name"
            className="h-10 pl-9 pr-3 text-xs rounded-input bg-surface border-border"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 3. Service Catalog List matching Fresha Image 3 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 scrollbar-none">
        {filteredServices.length === 0 ? (
          <div className="py-12 text-center space-y-1">
            <p className="text-xs font-semibold text-primary">No services found</p>
            <p className="text-3xs text-muted-foreground">Try searching with a different term</p>
          </div>
        ) : (
          categories.map((category) => {
            const catServices = groupedServices[category] || [];
            return (
              <div key={category} className="space-y-2">
                {/* Category Header with Count Badge (Image 3: "Hair & styling 4") */}
                <div className="flex items-center gap-2 px-1">
                  <h4 className="text-sm font-bold text-primary">{category}</h4>
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-surface-faded border border-border px-1.5 text-xs font-bold text-muted-foreground">
                    {catServices.length}
                  </span>
                </div>

                {/* Service Cards matching Image 3 with Cyan Left Indicator Bar */}
                <div className="space-y-2">
                  {catServices.map((service) => (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => onSelectService(service)}
                      data-partner-service-row
                      className="w-full flex items-center justify-between p-3.5 rounded-card border border-border bg-surface hover:bg-surface-faded transition-colors cursor-pointer text-left shadow-sm group"
                    >
                      <div className="flex items-center min-w-0">
                        {/* Vertical Accent Indicator Bar matching Fresha Image 3 */}
                        <div
                          className="w-1 h-9 rounded-pill bg-primary mr-3 shrink-0"
                          data-partner-service-accent
                        />

                        <div className="min-w-0">
                          <h5 className="truncate text-sm font-bold text-primary">
                            {service.name}
                          </h5>
                          <span className="text-xs text-muted-foreground">
                            {formatDuration(service.durationMinutes)}
                          </span>
                        </div>
                      </div>

                      {/* Price on Right matching Fresha Image 3 */}
                      <span
                        className="text-sm font-bold text-primary shrink-0 pl-3"
                        data-partner-service-price
                      >
                        {formatAppointmentMoney(service.price, currency)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
