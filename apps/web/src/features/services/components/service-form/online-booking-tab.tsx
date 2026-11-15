'use client';

import { Badge, Switch } from '@salon/ui';
import type { UseFormSetValue, UseFormWatch } from 'react-hook-form';
import type { ServiceFormValues } from '../../schema';

interface OnlineBookingTabProps {
  watch: UseFormWatch<ServiceFormValues>;
  setValue: UseFormSetValue<ServiceFormValues>;
}

export function OnlineBookingTab({ watch, setValue }: OnlineBookingTabProps) {
  const isBookable = watch('isBookable');

  return (
    <div className="space-y-6 animate-step-enter">
      <div>
        <h2 className="text-xl font-bold text-primary">Online booking</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Control whether clients can discover and book this service online.
        </p>
      </div>

      <div className="p-5 rounded-card border border-border bg-surface-faded flex items-center justify-between shadow-sm">
        <div className="space-y-1 pr-4">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-bold text-primary">Enable online booking</h3>
            <Badge variant={isBookable ? 'success' : 'secondary'} className="text-xs">
              {isBookable ? 'Enabled' : 'Disabled'}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed max-w-xl">
            When enabled, clients can view and book this treatment on your public booking page and
            online marketplace.
          </p>
        </div>

        <Switch
          id="service-online-booking-switch"
          checked={isBookable}
          onCheckedChange={() =>
            setValue('isBookable', !isBookable, { shouldValidate: true, shouldDirty: true })
          }
          aria-label="Online booking toggle"
        />
      </div>
    </div>
  );
}
