'use client';

import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@salon/ui';
import { ArrowLeft, ArrowRight, Globe } from 'lucide-react';
import { useState } from 'react';
import { useSession } from '@/features/auth/session';
import type { AddressSuggestion, BranchLocationAddress } from '@/features/branches/api';
import { AddressSuggestionInput } from '@/features/branches/components/branch-address-input';
import { BranchDeviceLocation } from '@/features/branches/components/branch-device-location';
import { branchAddressKey } from '@/features/branches/components/branch-editor-schema';
import {
  BranchPinPicker,
  type BranchPoint,
} from '@/features/branches/components/branch-pin-picker';
import { BranchTimezoneInput } from '@/features/branches/components/branch-timezone-input';
import { PAKISTAN_BRANCH_DEFAULTS } from '@/features/branches/location-defaults';
import { useAddressSuggestions } from '@/features/branches/use-branch-address-suggestions';
import { findOnboardingAddress, suggestOnboardingAddresses } from '../api';
import { DEFAULT_OPENING_HOURS, type OnboardingBranchData } from '../types';

interface StepLocationSimpleProps {
  initialData: OnboardingBranchData;
  defaultSalonName: string;
  onBack: () => void;
  onSkip?: () => void;
  onNext: (data: OnboardingBranchData) => void;
}

const COUNTRY_OPTIONS = [
  { code: 'PK', label: 'Pakistan (PK)' },
  { code: 'US', label: 'United States (US)' },
  { code: 'GB', label: 'United Kingdom (GB)' },
  { code: 'CA', label: 'Canada (CA)' },
  { code: 'AU', label: 'Australia (AU)' },
  { code: 'AE', label: 'United Arab Emirates (AE)' },
  { code: 'DE', label: 'Germany (DE)' },
  { code: 'FR', label: 'France (FR)' },
] as const;

const CURRENCY_OPTIONS = [
  { code: 'PKR', label: 'PKR — Pakistani Rupee' },
  { code: 'USD', label: 'USD — US Dollar ($)' },
  { code: 'GBP', label: 'GBP — British Pound (£)' },
  { code: 'EUR', label: 'EUR — Euro (€)' },
  { code: 'CAD', label: 'CAD — Canadian Dollar ($)' },
  { code: 'AUD', label: 'AUD — Australian Dollar ($)' },
  { code: 'AED', label: 'AED — UAE Dirham' },
] as const;

export function StepLocationSimple({
  initialData,
  defaultSalonName,
  onBack,
  onNext,
}: StepLocationSimpleProps) {
  const [branchName, setBranchName] = useState(
    initialData.name || (defaultSalonName ? `${defaultSalonName} (Main)` : ''),
  );
  const [addressLine1, setAddressLine1] = useState(initialData.addressLine1 || '');
  const [addressLine2, setAddressLine2] = useState(initialData.addressLine2 || '');
  const [city, setCity] = useState(initialData.city || '');
  const [state, setState] = useState(initialData.state || '');
  const [postalCode, setPostalCode] = useState(initialData.postalCode || '');
  const [countryCode, setCountryCode] = useState(
    initialData.countryCode || PAKISTAN_BRANCH_DEFAULTS.countryCode,
  );
  const [timezone, setTimezone] = useState(
    initialData.timezone || PAKISTAN_BRANCH_DEFAULTS.timezone,
  );
  const [currency, setCurrency] = useState(
    initialData.currency || PAKISTAN_BRANCH_DEFAULTS.currency,
  );
  const [error, setError] = useState<string | null>(null);

  const { user } = useSession();
  const [candidate, setCandidate] = useState<{ point: BranchPoint; addressKey?: string } | null>(
    null,
  );
  const [confirmedPin, setConfirmedPin] = useState(initialData.confirmedPin ?? null);
  const addressKey = branchAddressKey(addressLine1, city, countryCode);
  const savedPoint = confirmedPin?.addressKey === addressKey ? confirmedPin.point : null;
  const initialPoint =
    candidate && (!candidate.addressKey || candidate.addressKey === addressKey)
      ? candidate.point
      : savedPoint;
  const search = useAddressSuggestions({
    street: addressLine1,
    city: city.trim(),
    countryCode,
    enabled: Boolean(user),
    identity: `onboarding:${user?.id}`,
    lookup: (term, signal) => suggestOnboardingAddresses(term, countryCode, city.trim(), signal),
  });

  function selectAddress(result: AddressSuggestion, selectedCity: string) {
    setAddressLine1(result.addressLine1);
    setCity(selectedCity);
    if (result.state) setState(result.state);
    if (result.postalCode) setPostalCode(result.postalCode);
    setConfirmedPin(null);
    setCandidate(
      result.point
        ? {
            point: result.point,
            addressKey: branchAddressKey(result.addressLine1, selectedCity, countryCode),
          }
        : null,
    );
  }

  function useDeviceLocation(point: BranchPoint, address: BranchLocationAddress | null) {
    setCandidate({ point });
    setConfirmedPin(null);
    if (!address) return;
    setAddressLine1(address.addressLine1);
    setCity(address.city);
    setCountryCode(address.countryCode);
    if (address.state) setState(address.state);
    if (address.postalCode) setPostalCode(address.postalCode);
  }

  function handleSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError(null);

    const cleanStreet = addressLine1.trim();
    const cleanCity = city.trim();
    const cleanCountry = countryCode.trim().toUpperCase();
    const cleanTz = timezone.trim();
    const cleanCurrency = currency.trim().toUpperCase();

    if (!cleanStreet) {
      setError('Street address is required.');
      return;
    }

    if (!cleanCity) {
      setError('City is required.');
      return;
    }

    if (!cleanCountry || !cleanTz || !cleanCurrency) {
      setError('Country, timezone, and currency are required.');
      return;
    }

    try {
      new Intl.DateTimeFormat('en', { timeZone: cleanTz });
    } catch {
      setError('Choose a valid time zone, such as Asia/Karachi.');
      return;
    }

    onNext({
      ...initialData,
      name: branchName.trim() || `${defaultSalonName || 'Salon'} (Main)`,
      addressLine1: cleanStreet,
      addressLine2: addressLine2.trim() || null,
      city: cleanCity,
      state: state.trim() || null,
      postalCode: postalCode.trim() || null,
      countryCode: cleanCountry,
      timezone: cleanTz,
      confirmedPin: savedPoint ? confirmedPin : null,
      currency: cleanCurrency,
      openingHours: initialData.openingHours?.length
        ? initialData.openingHours
        : DEFAULT_OPENING_HOURS,
    });
  }

  return (
    <div className="w-full space-y-7">
      {/* Step Header */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Location & Regional Settings
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
          Where is your business located?
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-muted-foreground leading-relaxed max-w-xl">
          Enter your physical storefront address and confirm your branch timezone and currency.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-card border border-danger/30 bg-danger-subtle p-3.5 text-xs font-medium text-danger animate-step-enter max-w-xl"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5 max-w-3xl" noValidate>
        {/* Branch / Location Name */}
        <div className="space-y-1.5">
          <label htmlFor="manual-branch-name" className="block text-xs font-bold text-primary">
            Location name <span className="text-muted-foreground font-normal">(optional)</span>
          </label>
          <input
            id="manual-branch-name"
            type="text"
            value={branchName}
            onChange={(e) => setBranchName(e.target.value)}
            placeholder="e.g. Gulberg branch"
            className="w-full h-11 px-3.5 rounded-input border border-border bg-surface text-sm text-primary placeholder:text-muted-foreground shadow-sm transition-[border-color,box-shadow] duration-150 ease-out"
          />
        </div>

        <AddressSuggestionInput
          enabled={Boolean(user)}
          field={{
            value: addressLine1,
            onChange: (event) => setAddressLine1(event.target.value),
            onBlur: () => {},
          }}
          fieldState={{ invalid: Boolean(error && !addressLine1.trim()) }}
          city={city}
          search={search}
          onSelect={selectAddress}
        />
        {user && (
          <BranchDeviceLocation lookupAddress={findOnboardingAddress} onUse={useDeviceLocation} />
        )}
        {initialPoint && (
          <BranchPinPicker
            key={JSON.stringify(initialPoint)}
            address={[addressLine1, city].filter(Boolean).join(', ')}
            initialPoint={initialPoint}
            confirmedPoint={savedPoint}
            canConfirm={Boolean(addressLine1.trim() && city.trim() && countryCode)}
            onConfirm={(point) => {
              setConfirmedPin({ addressKey, point });
              if (candidate) setCandidate({ ...candidate, addressKey });
            }}
            showOnSelection={Boolean(candidate)}
            enabled
          />
        )}

        {/* Apt / Suite (Optional) */}
        <div className="space-y-1.5">
          <label htmlFor="manual-address2" className="block text-xs font-bold text-primary">
            Apt, suite, or unit{' '}
            <span className="text-muted-foreground font-normal">(optional)</span>
          </label>
          <input
            id="manual-address2"
            type="text"
            value={addressLine2}
            onChange={(e) => setAddressLine2(e.target.value)}
            placeholder="Suite, floor, or unit number"
            className="w-full h-11 px-3.5 rounded-input border border-border bg-surface text-sm text-primary placeholder:text-muted-foreground shadow-sm transition-[border-color,box-shadow] duration-150 ease-out"
          />
        </div>

        {/* City, State & Postal Code */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="manual-city" className="block text-xs font-bold text-primary">
              City{' '}
              <span className="text-danger" aria-hidden="true">
                *
              </span>
              <span className="sr-only">(required)</span>
            </label>
            <input
              id="manual-city"
              type="text"
              required
              aria-required="true"
              aria-invalid={Boolean(error && !city.trim())}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City"
              className="w-full h-11 px-3.5 rounded-input border border-border bg-surface text-sm text-primary placeholder:text-muted-foreground shadow-sm transition-[border-color,box-shadow] duration-150 ease-out"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="manual-state" className="block text-xs font-bold text-primary">
              State / Region <span className="text-muted-foreground font-normal">(optional)</span>
            </label>
            <input
              id="manual-state"
              type="text"
              value={state}
              onChange={(e) => setState(e.target.value)}
              placeholder="State or province"
              className="w-full h-11 px-3.5 rounded-input border border-border bg-surface text-sm text-primary placeholder:text-muted-foreground shadow-sm transition-[border-color,box-shadow] duration-150 ease-out"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="manual-postal" className="block text-xs font-bold text-primary">
              Postal code <span className="text-muted-foreground font-normal">(optional)</span>
            </label>
            <input
              id="manual-postal"
              type="text"
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              placeholder="ZIP or postal code"
              className="w-full h-11 px-3.5 rounded-input border border-border bg-surface text-sm text-primary placeholder:text-muted-foreground shadow-sm transition-[border-color,box-shadow] duration-150 ease-out"
            />
          </div>
        </div>

        {/* Regional Locale Confirmation (`FE-16`): Country, Timezone, Currency */}
        <div className="rounded-card border border-border bg-surface p-4 space-y-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold text-primary">
            <Globe className="h-4 w-4 text-primary" />
            <span>Regional & Scheduling Settings</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="manual-country" className="block text-xs font-bold text-primary">
                Country <span className="text-danger">*</span>
              </label>
              <Select value={countryCode} onValueChange={setCountryCode}>
                <SelectTrigger
                  id="manual-country"
                  className="h-11 rounded-input text-xs font-medium"
                >
                  <SelectValue placeholder="Select country" />
                </SelectTrigger>
                <SelectContent>
                  {COUNTRY_OPTIONS.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="manual-timezone" className="block text-xs font-bold text-primary">
                Branch timezone <span className="text-danger">*</span>
              </label>
              <BranchTimezoneInput id="manual-timezone" value={timezone} onChange={setTimezone} />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="manual-currency" className="block text-xs font-bold text-primary">
                Currency <span className="text-danger">*</span>
              </label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger
                  id="manual-currency"
                  className="h-11 rounded-input text-xs font-medium"
                >
                  <SelectValue placeholder="Select currency" />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCY_OPTIONS.map((cur) => (
                    <SelectItem key={cur.code} value={cur.code}>
                      {cur.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Navigation Actions */}
        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onBack}
            className="w-full sm:w-auto h-12 px-6 text-sm font-semibold gap-2 rounded-btn"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </Button>

          <Button
            type="submit"
            size="lg"
            className="w-full sm:w-auto h-12 px-8 text-sm font-semibold gap-2 rounded-btn shadow-sm"
          >
            <span>Continue</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </div>
  );
}
