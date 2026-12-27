'use client';

import { Button } from '@salon/ui';
import { Clock } from 'lucide-react';
import type { MarketplaceService } from '../types';

interface SalonServiceMenuProps {
  services: MarketplaceService[];
  onBookService: (service: MarketplaceService) => void;
}

export function SalonServiceMenu({ services, onBookService }: SalonServiceMenuProps) {
  if (!services || services.length === 0) {
    return (
      <div className="rounded-card border border-border bg-surface p-6 text-center text-xs text-muted-foreground">
        No public services listed for online booking currently.
      </div>
    );
  }

  // Group services by categoryName
  const grouped = services.reduce<Record<string, MarketplaceService[]>>((acc, s) => {
    const cat = s.categoryName || 'General Services';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(s);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h2 className="text-lg font-bold text-primary">Services Menu</h2>
        <span className="text-xs text-muted-foreground">{services.length} services available</span>
      </div>

      <div className="space-y-6">
        {Object.entries(grouped).map(([category, items]) => (
          <div key={category} className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {category}
            </h3>

            <div className="divide-y divide-border/60 rounded-card border border-border bg-surface overflow-hidden shadow-sm">
              {items.map((service) => (
                <div
                  key={service.id}
                  className="flex items-center justify-between gap-4 p-4 hover:bg-surface-faded transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <h4 className="text-sm font-bold text-primary truncate">{service.name}</h4>
                    {service.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {service.description}
                      </p>
                    )}
                    <div className="flex items-center gap-1.5 text-2xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      <span>{service.durationMinutes} mins</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="text-sm font-bold text-primary">{service.defaultPrice}</span>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => onBookService(service)}
                      className="rounded-btn bg-primary text-primary-foreground hover:bg-gray-800 font-bold px-4 h-8 text-xs cursor-pointer touch-manipulation"
                    >
                      Book
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
