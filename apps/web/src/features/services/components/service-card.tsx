'use client';

import { Button } from '@salon/ui';
import { ChevronRight, Clock, Trash2 } from 'lucide-react';
import { useCapability } from '@/features/rbac';
import { Money } from '@/lib/money';
import { serviceAccess } from '../access';
import { getServicePalette } from '../color-palette';
import type { Service } from '../types';

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}

interface ServiceCardProps {
  service: Service;
  onSelect: (service: Service) => void;
  onDelete: (service: Service) => void;
}

export function ServiceCard({ service, onSelect, onDelete }: ServiceCardProps) {
  const palette = getServicePalette(service.color);
  const { allowed: canDelete } = useCapability(serviceAccess.delete);

  return (
    // biome-ignore lint/a11y/useSemanticElements: Card contains nested interactive buttons (view, delete)
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(service)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(service);
        }
      }}
      className={`group flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-card border border-border border-l-4 ${palette.borderClass} bg-surface p-4 shadow-sm hover:border-gray-300 hover:shadow-sm active:scale-[0.995] transition-[border-color,background-color,box-shadow,transform] duration-150 ease-out transform-gpu cursor-pointer select-none`}
    >
      {/* Title, Duration & Description */}
      <div className="space-y-1 min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-xs sm:text-sm font-bold text-primary group-hover:underline truncate">
            {service.name}
          </span>
          {!service.isBookable && (
            <span className="rounded-pill bg-surface-faded border border-border px-1.5 py-0.5 text-2xs font-medium text-muted-foreground">
              Offline only
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-2xs font-medium text-muted-foreground">
          <Clock className="h-3 w-3 shrink-0" />
          <span>{formatDuration(service.defaultDurationMinutes)}</span>
        </div>

        {service.description && (
          <p className="text-xs text-muted-foreground line-clamp-2 pt-0.5">{service.description}</p>
        )}
      </div>

      {/* Price & Actions */}
      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/50">
        <span className="text-sm font-bold text-primary">
          <Money value={service.defaultPrice} />
        </span>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(service);
            }}
            className="text-xs text-primary group-hover:translate-x-0.5 transition-transform cursor-pointer gap-1 h-8 px-2"
            aria-label="View service details"
          >
            <span>View</span>
            <ChevronRight className="h-3.5 w-3.5 ml-0.5" />
          </Button>

          {canDelete && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(service);
              }}
              className="h-8 w-8 rounded-btn text-muted-foreground hover:text-danger hover:bg-danger-subtle cursor-pointer"
              aria-label="Delete service"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
