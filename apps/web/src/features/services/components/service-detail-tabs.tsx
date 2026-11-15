'use client';

import { Badge } from '@salon/ui';
import { Money } from '@/lib/money';
import { ColorDot } from '../color-palette';
import type { Service } from '../types';
import type { ServiceDetailTab } from './service-detail-drawer';

interface ServiceDetailTabsProps {
  activeTab: ServiceDetailTab;
  service: Service;
  categoryName: string;
}

export function ServiceDetailTabs({ activeTab, service, categoryName }: ServiceDetailTabsProps) {
  return (
    <div className="space-y-6 animate-step-enter">
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="p-4 rounded-input border border-border bg-surface-faded/30 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Treatment Description
            </h4>
            <p className="text-xs text-primary leading-relaxed whitespace-pre-wrap">
              {service.description || 'No description provided for this treatment.'}
            </p>
          </div>

          <div className="p-4 rounded-input border border-border bg-surface-faded/30 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Catalog Classification
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-muted-foreground block text-2xs">Category</span>
                <span className="font-semibold text-primary">{categoryName}</span>
              </div>
              <div>
                <span className="text-muted-foreground block text-2xs">Calendar Color</span>
                <div className="flex items-center gap-2 pt-0.5">
                  <ColorDot color={service.color || 'service-1'} className="h-3.5 w-3.5" />
                  <span className="font-semibold text-primary capitalize">
                    {service.color || 'Default'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'pricing' && (
        <div className="space-y-5">
          <div className="p-4 rounded-input border border-border bg-surface-faded/30 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Pricing & Standard Duration
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-muted-foreground block text-2xs">Default Price</span>
                <Money value={service.defaultPrice} className="text-base font-bold text-primary" />
              </div>
              <div>
                <span className="text-muted-foreground block text-2xs">Duration</span>
                <span className="text-base font-bold text-primary">
                  {service.defaultDurationMinutes} min
                </span>
              </div>
            </div>
          </div>

          {(service.bufferBeforeMinutes > 0 || service.bufferAfterMinutes > 0) && (
            <div className="p-4 rounded-input border border-border bg-surface-faded/30 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Buffer & Processing Times
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-muted-foreground block text-2xs">Prep time before</span>
                  <span className="font-semibold text-primary">
                    {service.bufferBeforeMinutes} min
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-2xs">Clean-up after</span>
                  <span className="font-semibold text-primary">
                    {service.bufferAfterMinutes} min
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'online' && (
        <div className="space-y-5">
          <div className="p-4 rounded-input border border-border bg-surface-faded/30 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Online Booking Channel
              </h4>
              <Badge variant={service.isBookable ? 'success' : 'outline'}>
                {service.isBookable ? 'Enabled' : 'Disabled'}
              </Badge>
            </div>
            <p className="text-xs text-primary leading-relaxed">
              {service.isBookable
                ? 'This service is currently visible and bookable by clients online via your booking link.'
                : 'This service is marked for offline or in-salon use only and will not show on client booking portals.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
