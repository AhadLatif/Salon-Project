'use client';

import { Input } from '@salon/ui';
import { useState } from 'react';
import type { Control, FieldErrors, UseFormRegister, UseFormSetValue } from 'react-hook-form';
import { Controller, useWatch } from 'react-hook-form';
import { useActiveBusiness } from '@/features/business/context';
import type { BranchLocationAddress } from '../api';
import type { Branch } from '../types';
import { BranchAddressInput } from './branch-address-input';
import { BranchDeviceLocation } from './branch-device-location';
import { type BranchFormValues, branchAddressKey } from './branch-editor-schema';
import { BranchPinPicker, type BranchPoint, readBranchPoint } from './branch-pin-picker';
import { BranchTimezoneInput } from './branch-timezone-input';

interface BranchEditorAddressPanelProps {
  enabled: boolean;
  setValue: UseFormSetValue<BranchFormValues>;
  register: UseFormRegister<BranchFormValues>;
  control: Control<BranchFormValues>;
  errors: FieldErrors<BranchFormValues>;
  branch?: Branch | undefined;
}

export function BranchEditorAddressPanel({
  enabled,
  setValue,
  register,
  control,
  errors,
  branch,
}: BranchEditorAddressPanelProps) {
  const { activeBusiness } = useActiveBusiness();
  const [street, city, country, confirmedPin] = useWatch({
    control,
    name: ['addressLine1', 'city', 'countryCode', 'confirmedPin'],
  });
  const [suggested, setSuggested] = useState<{ key: string; point: BranchPoint | null } | null>(
    null,
  );
  const [devicePin, setDevicePin] = useState<{ point: BranchPoint; addressKey?: string } | null>(
    null,
  );
  const key = branchAddressKey(street, city, country);
  const savedPoint =
    branch && key === branchAddressKey(branch.addressLine1, branch.city, branch.countryCode)
      ? readBranchPoint(branch.latitude ?? '', branch.longitude ?? '')
      : null;
  const matchedSuggestion = suggested?.key === key ? suggested : null;
  const confirmedPoint = confirmedPin?.addressKey === key ? confirmedPin.point : null;
  const devicePoint =
    devicePin && (!devicePin.addressKey || devicePin.addressKey === key) ? devicePin.point : null;
  const initialPoint = devicePoint ?? matchedSuggestion?.point ?? savedPoint ?? confirmedPoint;

  function useDeviceLocation(point: BranchPoint, address: BranchLocationAddress | null) {
    setValue('confirmedPin', null, { shouldDirty: true });
    setSuggested(null);
    setDevicePin({ point });
    if (!address) return;
    const options = { shouldDirty: true, shouldValidate: true };
    setValue('addressLine1', address.addressLine1, options);
    setValue('city', address.city, options);
    setValue('countryCode', address.countryCode, options);
    if (address.state) setValue('state', address.state, options);
    if (address.postalCode) setValue('postalCode', address.postalCode, options);
  }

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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="branch-country" className="text-sm font-semibold text-primary">
              Country Code (2 letters) <span className="text-danger">*</span>
            </label>
            <Input
              id="branch-country"
              placeholder="PK"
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
            <label htmlFor="branch-city" className="text-sm font-semibold text-primary">
              City <span className="text-danger">*</span>
            </label>
            <Input
              id="branch-city"
              placeholder="e.g. Lahore"
              aria-invalid={Boolean(errors.city)}
              className="h-10 text-sm rounded-input bg-surface border-border"
              {...register('city')}
            />
            {errors.city && <p className="text-xs text-danger">{errors.city.message}</p>}
          </div>
        </div>
        <BranchAddressInput
          control={control}
          setValue={setValue}
          enabled={enabled}
          onSelectAddress={(result, selectedCity) => {
            setDevicePin(null);
            setSuggested({
              key: branchAddressKey(result.addressLine1, selectedCity, country),
              point: result.point,
            });
          }}
        />

        {enabled && activeBusiness && (
          <BranchDeviceLocation
            key={activeBusiness.id}
            businessId={activeBusiness.id}
            onUse={useDeviceLocation}
          />
        )}

        {devicePoint && !confirmedPoint && (
          <p className="text-xs text-muted-foreground">
            You can correct the street or city and keep this pin. Review both before confirming.
          </p>
        )}
        {initialPoint ? (
          <BranchPinPicker
            key={JSON.stringify([
              devicePoint ? 'device' : key,
              initialPoint.latitude,
              initialPoint.longitude,
            ])}
            address={[street.trim(), city.trim()].filter(Boolean).join(', ')}
            initialPoint={initialPoint}
            confirmedPoint={confirmedPoint}
            onConfirm={(point) => {
              if (devicePoint) setDevicePin({ point: devicePoint, addressKey: key });
              setValue('confirmedPin', { addressKey: key, point }, { shouldDirty: true });
            }}
            canConfirm={Boolean(
              street.trim() && city.trim() && /^[A-Za-z]{2}$/.test(country.trim()),
            )}
            showOnSelection={Boolean(devicePoint || matchedSuggestion?.point)}
            enabled={enabled}
          />
        ) : (
          <p className="text-xs text-muted-foreground">
            {matchedSuggestion
              ? 'We couldn’t place this address on the map. You can still continue with this address.'
              : 'Select a street address from the suggestions to check it on the map, or continue with the address you entered.'}
          </p>
        )}
        {branch?.latitude != null && !savedPoint && !confirmedPoint && (
          <p className="text-xs text-muted-foreground">
            Saving the new address will remove the previous entrance pin unless you choose a new
            one.
          </p>
        )}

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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="branch-state" className="text-sm font-semibold text-primary">
              State / Province
            </label>
            <Input
              id="branch-state"
              placeholder="e.g. Punjab"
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
              placeholder="e.g. 54000"
              className="h-10 text-sm rounded-input bg-surface border-border"
              {...register('postalCode')}
            />
          </div>
        </div>

        {/* Regional Settings */}
        <div className="pt-4 border-t border-border space-y-6">
          <h3 className="text-base font-bold text-primary">Regional Localization</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label htmlFor="branch-currency" className="text-sm font-semibold text-primary">
                Currency (3 letters) <span className="text-danger">*</span>
              </label>
              <Input
                id="branch-currency"
                placeholder="PKR"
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
              <Controller
                name="timezone"
                control={control}
                render={({ field }) => (
                  <BranchTimezoneInput
                    id="branch-timezone"
                    value={field.value}
                    onChange={field.onChange}
                    invalid={Boolean(errors.timezone)}
                  />
                )}
              />
              {errors.timezone && <p className="text-xs text-danger">{errors.timezone.message}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
