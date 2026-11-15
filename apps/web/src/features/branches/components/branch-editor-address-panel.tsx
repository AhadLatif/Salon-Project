'use client';

import { Input } from '@salon/ui';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import type { BranchFormValues } from './branch-editor-schema';

interface BranchEditorAddressPanelProps {
  register: UseFormRegister<BranchFormValues>;
  errors: FieldErrors<BranchFormValues>;
}

export function BranchEditorAddressPanel({ register, errors }: BranchEditorAddressPanelProps) {
  return (
    <div className="space-y-8 animate-step-enter">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-primary">
          Address & Regional Settings
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
          Configure physical address location, timezone, and operational currency for this branch.
        </p>
      </div>

      <div className="space-y-6 max-w-2xl">
        {/* Physical Address */}
        <div className="space-y-2">
          <label htmlFor="branch-address1" className="text-sm font-semibold text-primary">
            Street Address (Line 1) <span className="text-danger">*</span>
          </label>
          <Input
            id="branch-address1"
            placeholder="e.g. 123 Main Street"
            aria-invalid={Boolean(errors.addressLine1)}
            className="h-10 text-sm rounded-input bg-surface border-border"
            {...register('addressLine1')}
          />
          {errors.addressLine1 && (
            <p className="text-xs text-danger">{errors.addressLine1.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="branch-address2" className="text-sm font-semibold text-primary">
            Apartment, Suite, Unit (Line 2)
          </label>
          <Input
            id="branch-address2"
            placeholder="e.g. Suite 400"
            className="h-10 text-sm rounded-input bg-surface border-border"
            {...register('addressLine2')}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="space-y-2">
            <label htmlFor="branch-city" className="text-sm font-semibold text-primary">
              City <span className="text-danger">*</span>
            </label>
            <Input
              id="branch-city"
              placeholder="e.g. New York"
              aria-invalid={Boolean(errors.city)}
              className="h-10 text-sm rounded-input bg-surface border-border"
              {...register('city')}
            />
            {errors.city && <p className="text-xs text-danger">{errors.city.message}</p>}
          </div>

          <div className="space-y-2">
            <label htmlFor="branch-state" className="text-sm font-semibold text-primary">
              State / Province
            </label>
            <Input
              id="branch-state"
              placeholder="e.g. NY"
              className="h-10 text-sm rounded-input bg-surface border-border"
              {...register('state')}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="branch-postal" className="text-sm font-semibold text-primary">
              Postal Code
            </label>
            <Input
              id="branch-postal"
              placeholder="e.g. 10001"
              className="h-10 text-sm rounded-input bg-surface border-border"
              {...register('postalCode')}
            />
          </div>
        </div>

        {/* Regional Settings */}
        <div className="pt-4 border-t border-border space-y-6">
          <h3 className="text-base font-bold text-primary">Regional Localization</h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-2">
              <label htmlFor="branch-country" className="text-sm font-semibold text-primary">
                Country Code (2 letters) <span className="text-danger">*</span>
              </label>
              <Input
                id="branch-country"
                placeholder="US"
                maxLength={2}
                aria-invalid={Boolean(errors.countryCode)}
                className="h-10 text-sm uppercase rounded-input bg-surface border-border"
                {...register('countryCode')}
              />
              {errors.countryCode && (
                <p className="text-xs text-danger">{errors.countryCode.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="branch-currency" className="text-sm font-semibold text-primary">
                Currency (3 letters) <span className="text-danger">*</span>
              </label>
              <Input
                id="branch-currency"
                placeholder="USD"
                maxLength={3}
                aria-invalid={Boolean(errors.currency)}
                className="h-10 text-sm uppercase rounded-input bg-surface border-border"
                {...register('currency')}
              />
              {errors.currency && <p className="text-xs text-danger">{errors.currency.message}</p>}
            </div>

            <div className="space-y-2">
              <label htmlFor="branch-timezone" className="text-sm font-semibold text-primary">
                Timezone <span className="text-danger">*</span>
              </label>
              <Input
                id="branch-timezone"
                placeholder="America/New_York"
                aria-invalid={Boolean(errors.timezone)}
                className="h-10 text-sm rounded-input bg-surface border-border"
                {...register('timezone')}
              />
              {errors.timezone && <p className="text-xs text-danger">{errors.timezone.message}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
