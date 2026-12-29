'use client';

import { Button, cn } from '@salon/ui';
import { Check, Shuffle } from 'lucide-react';
import type { MarketplaceService, MarketplaceStaff } from '../types';

interface BookingServicesStepProps {
  services: MarketplaceService[];
  selectedServices: MarketplaceService[];
  onToggleService: (service: MarketplaceService) => void;
  onNext: () => void;
}

export function BookingServicesStep({
  services,
  selectedServices,
  onToggleService,
  onNext,
}: BookingServicesStepProps) {
  return (
    <div className="space-y-6">
      {selectedServices.length === 5 && (
        <p className="text-xs text-muted-foreground" role="status">
          You can book up to five treatments in one visit.
        </p>
      )}
      <div className="divide-y divide-border/60 rounded-card border border-border bg-surface overflow-hidden shadow-sm">
        {services.map((service) => {
          const isChecked = selectedServices.some((s) => s.id === service.id);
          return (
            <button
              type="button"
              key={service.id}
              aria-pressed={isChecked}
              disabled={!isChecked && selectedServices.length === 5}
              onClick={() => onToggleService(service)}
              className={cn(
                'flex w-full text-left items-center justify-between gap-3 p-4 sm:p-5 cursor-pointer transition-colors',
                isChecked ? 'bg-primary/5' : 'hover:bg-surface-faded',
              )}
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-sm font-bold text-primary truncate">{service.name}</p>
                <p className="text-xs text-muted-foreground">{service.durationMinutes} mins</p>
                <p className="text-sm font-bold text-primary pt-1">{service.defaultPrice}</p>
              </div>

              <div
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors',
                  isChecked
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border text-transparent',
                )}
              >
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </div>
            </button>
          );
        })}
      </div>

      <Button
        size="lg"
        onClick={onNext}
        className="w-full rounded-btn bg-primary text-primary-foreground hover:bg-gray-800 font-bold text-sm h-12 cursor-pointer"
      >
        Continue
      </Button>
    </div>
  );
}

interface BookingProfessionalStepProps {
  staff: MarketplaceStaff[];
  selectedStaff: MarketplaceStaff | null;
  onSelectStaff: (member: MarketplaceStaff | null) => void;
}

export function BookingProfessionalStep({
  staff,
  selectedStaff,
  onSelectStaff,
}: BookingProfessionalStepProps) {
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => onSelectStaff(null)}
        className={cn(
          'flex w-full items-center justify-between rounded-card border p-4 sm:p-5 text-left transition-colors cursor-pointer',
          selectedStaff === null
            ? 'border-primary bg-primary/5'
            : 'border-border bg-surface hover:bg-surface-faded',
        )}
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-faded text-primary">
            <Shuffle className="h-5 w-5" />
          </div>
          <div>
            <span className="text-sm font-bold text-primary block">Any professional</span>
            <span className="text-xs text-muted-foreground block">Maximum availability</span>
          </div>
        </div>
        <span className="rounded-btn border border-border px-4 py-1.5 text-xs font-semibold text-primary">
          Select
        </span>
      </button>

      {staff.map((member) => (
        <button
          key={member.id}
          type="button"
          onClick={() => onSelectStaff(member)}
          className={cn(
            'flex w-full items-center justify-between rounded-card border p-4 sm:p-5 text-left transition-colors cursor-pointer',
            selectedStaff?.id === member.id
              ? 'border-primary bg-primary/5'
              : 'border-border bg-surface hover:bg-surface-faded',
          )}
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-faded text-primary font-bold text-sm">
              {member.displayName.charAt(0)}
            </div>
            <div>
              <span className="text-sm font-bold text-primary block">{member.displayName}</span>
              <span className="text-xs text-muted-foreground block">
                {member.jobTitle || 'Specialist'}
              </span>
            </div>
          </div>
          <span className="rounded-btn border border-border px-4 py-1.5 text-xs font-semibold text-primary">
            Select
          </span>
        </button>
      ))}
    </div>
  );
}
