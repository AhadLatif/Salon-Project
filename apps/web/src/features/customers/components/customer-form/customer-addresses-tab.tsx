'use client';

import { Input } from '@salon/ui';
import type { UseFormRegister } from 'react-hook-form';
import type { ClientFormValues } from '../../schema';

interface CustomerAddressesTabProps {
  register: UseFormRegister<ClientFormValues>;
}

export function CustomerAddressesTab({ register }: CustomerAddressesTabProps) {
  return (
    <div className="space-y-8 animate-step-enter">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-primary">Addresses</h2>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            Client residential and postal address records. Fields below are disabled so no entered
            details are silently discarded.
          </p>
        </div>
      </div>

      <fieldset disabled className="space-y-6 border-0 p-0 m-0 min-w-0 opacity-60">
        <div className="space-y-2">
          <label htmlFor="client-address-line1" className="text-sm font-semibold text-primary">
            Address line 1
          </label>
          <Input
            id="client-address-line1"
            placeholder="Street address or P.O. Box"
            className="h-11 sm:h-12 rounded-input text-sm px-4"
            {...register('addressLine1')}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="client-address-line2" className="text-sm font-semibold text-primary">
            Address line 2
          </label>
          <Input
            id="client-address-line2"
            placeholder="Apartment, suite, unit, building, floor, etc."
            className="h-11 sm:h-12 rounded-input text-sm px-4"
            {...register('addressLine2')}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="client-address-city" className="text-sm font-semibold text-primary">
              City
            </label>
            <Input
              id="client-address-city"
              placeholder="City"
              className="h-11 sm:h-12 rounded-input text-sm px-4"
              {...register('city')}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="client-address-state" className="text-sm font-semibold text-primary">
              State / Province
            </label>
            <Input
              id="client-address-state"
              placeholder="State or Province"
              className="h-11 sm:h-12 rounded-input text-sm px-4"
              {...register('stateProvince')}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="client-address-postal" className="text-sm font-semibold text-primary">
              Postal code
            </label>
            <Input
              id="client-address-postal"
              placeholder="Postal or ZIP code"
              className="h-11 sm:h-12 rounded-input text-sm px-4"
              {...register('postalCode')}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="client-address-country" className="text-sm font-semibold text-primary">
              Country
            </label>
            <Input
              id="client-address-country"
              placeholder="Country"
              className="h-11 sm:h-12 rounded-input text-sm px-4"
              {...register('country')}
            />
          </div>
        </div>
      </fieldset>
    </div>
  );
}
