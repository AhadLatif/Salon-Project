'use client';

import { Input } from '@salon/ui';
import { type KeyboardEvent, useId, useState } from 'react';
import { type Control, type UseFormSetValue, useController, useWatch } from 'react-hook-form';
import type { AddressSuggestion } from '../api';
import { useBranchAddressSuggestions } from '../use-branch-address-suggestions';
import type { BranchFormValues } from './branch-editor-schema';

interface Props {
  control: Control<BranchFormValues>;
  setValue: UseFormSetValue<BranchFormValues>;
  enabled: boolean;
  onSelectAddress: (result: AddressSuggestion, city: string) => void;
}

export function BranchAddressInput({ control, setValue, enabled, onSelectAddress }: Props) {
  const { field, fieldState } = useController({ name: 'addressLine1', control });
  const [country, city] = useWatch({ control, name: ['countryCode', 'city'] });
  const search = useBranchAddressSuggestions({
    street: field.value,
    countryCode: country.trim().toUpperCase(),
    city: city.trim(),
    enabled,
  });
  return (
    <AddressSuggestionInput
      enabled={enabled}
      field={field}
      fieldState={fieldState}
      city={city}
      search={search}
      onSelect={(result, selectedCity) => {
        const options = { shouldDirty: true, shouldValidate: true };
        setValue('addressLine1', result.addressLine1, options);
        if (!city.trim() && selectedCity) setValue('city', selectedCity, options);
        if (result.state) setValue('state', result.state, options);
        if (result.postalCode) setValue('postalCode', result.postalCode, options);
        onSelectAddress(result, selectedCity);
      }}
    />
  );
}

export function AddressSuggestionInput({
  enabled,
  field,
  fieldState,
  city,
  search,
  onSelect,
}: {
  enabled: boolean;
  field: {
    value: string;
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
    onBlur: () => void;
    name?: string;
    ref?: React.Ref<HTMLInputElement>;
  };
  fieldState: { invalid: boolean; error?: { message?: string | undefined } | undefined };
  city: string;
  search: ReturnType<typeof useBranchAddressSuggestions>;
  onSelect: Props['onSelectAddress'];
}) {
  const { matches, status } = search;
  const [active, setActive] = useState(-1);
  const listId = useId();
  const selected = matches[active];

  function close() {
    search.stopSearch();
    setActive(-1);
  }

  function choose(result: AddressSuggestion) {
    close();
    // A district or cantonment returned by the provider may differ from the owner's city.
    onSelect(result, city.trim() || result.city || '');
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Escape' && search.isEditing) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
    if (!matches.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next =
        e.key === 'ArrowDown'
          ? (active + 1) % matches.length
          : active <= 0
            ? matches.length - 1
            : active - 1;
      setActive(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'Enter' && selected) {
      e.preventDefault();
      choose(selected);
    }
  }

  return (
    <div className="space-y-2">
      <label htmlFor="branch-address1" className="text-sm font-semibold text-primary">
        Street address (line 1) <span className="text-danger">*</span>
      </label>
      <Input
        {...field}
        id="branch-address1"
        role="combobox"
        aria-autocomplete="list"
        aria-controls={matches.length ? listId : undefined}
        aria-expanded={!!matches.length}
        aria-activedescendant={selected ? `${listId}-${active}` : undefined}
        aria-invalid={fieldState.invalid}
        autoComplete="off"
        placeholder="Street, building or landmark"
        className="h-10 text-sm rounded-input bg-surface border-border"
        onChange={(e) => {
          field.onChange(e);
          search.startSearch();
          setActive(-1);
        }}
        onBlur={() => {
          field.onBlur();
          close();
        }}
        onKeyDown={handleKeyDown}
      />
      {fieldState.error && <p className="text-xs text-danger">{fieldState.error.message}</p>}
      <div role="status" className="text-xs text-muted-foreground">
        {status}
      </div>
      {matches.length > 0 && (
        <div
          id={listId}
          role="listbox"
          aria-label="Street address suggestions"
          className="rounded-card border border-border divide-y divide-border bg-surface"
        >
          {matches.map((result, index) => (
            <button
              type="button"
              tabIndex={-1}
              key={result.label}
              role="option"
              id={`${listId}-${index}`}
              aria-selected={active === index}
              className="block w-full text-left cursor-pointer break-words px-3 py-3 text-sm text-primary hover:bg-surface-faded aria-selected:bg-surface-faded"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(result)}
            >
              {result.label}
            </button>
          ))}
        </div>
      )}
      {enabled && (
        <p className="text-xs text-muted-foreground">
          Suggestions by{' '}
          <a
            className="underline"
            href="https://www.geoapify.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Geoapify
          </a>{' '}
          · ©{' '}
          <a
            className="underline"
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noopener noreferrer"
          >
            OpenStreetMap contributors
          </a>
        </p>
      )}
    </div>
  );
}
