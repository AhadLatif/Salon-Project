'use client';

import { Button } from '@salon/ui';
import { ArrowRight, Building2, Globe, Phone } from 'lucide-react';
import { useState } from 'react';
import type { OnboardingBusinessData } from '../types';

interface StepBusinessNameProps {
  initialData: OnboardingBusinessData;
  defaultEmail: string;
  onNext: (data: Partial<OnboardingBusinessData>) => void;
}

export function StepBusinessName({ initialData, defaultEmail, onNext }: StepBusinessNameProps) {
  const [name, setName] = useState(initialData.name || '');
  const [slug, setSlug] = useState(initialData.slug || '');
  const [phoneNumber, setPhoneNumber] = useState(initialData.phoneNumber || '');
  const [email] = useState(initialData.email || defaultEmail);
  const [isEditingSlug, setIsEditingSlug] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleNameChange(val: string) {
    setName(val);
    if (!isEditingSlug) {
      const generated = val
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      setSlug(generated);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setError('Please enter a business name with at least 2 characters.');
      return;
    }

    const finalSlug =
      slug.trim() ||
      trimmedName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    onNext({
      name: trimmedName,
      slug: finalSlug,
      phoneNumber: phoneNumber.trim() || '+15551234567',
      email: email?.trim() || defaultEmail?.trim() || 'partner@salon.com',
    });
  }

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-8">
      {/* Step Header with calibrated typography */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Account setup
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
          What is your business name?
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-muted-foreground leading-relaxed max-w-xl">
          The name your clients will see on your booking profile and marketplace listings.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-card border border-danger/30 bg-danger-subtle p-3.5 text-xs font-medium text-danger"
        >
          {error}
        </div>
      )}

      {/* Main Input Fields */}
      <div className="space-y-6 max-w-xl">
        {/* Business Name Field (Required) */}
        <div className="space-y-2">
          <label htmlFor="business-name" className="block text-xs font-bold text-primary">
            Business name{' '}
            <span className="text-danger" aria-hidden="true">
              *
            </span>
            <span className="sr-only">(required)</span>
          </label>
          <div className="relative">
            <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <input
              id="business-name"
              type="text"
              required
              aria-required="true"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Luxe Hair Studio"
              className="w-full h-12 pl-12 pr-4 rounded-input border border-border bg-surface text-base text-primary placeholder:text-muted-foreground shadow-sm transition-[border-color,box-shadow] duration-150 ease-out"
            />
          </div>
        </div>

        {/* Live booking link handle */}
        <div className="rounded-input border border-border bg-gray-50 p-3.5 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 overflow-hidden">
            <Globe className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">Booking link:</span>
            <span className="truncate font-mono font-semibold text-primary">
              salon.com/{slug || 'your-business'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsEditingSlug(!isEditingSlug)}
            className="font-semibold text-primary hover:underline shrink-0 cursor-pointer"
          >
            {isEditingSlug ? 'Done' : 'Customize'}
          </button>
        </div>

        {isEditingSlug && (
          <div className="space-y-1">
            <label
              htmlFor="business-slug"
              className="block text-2xs font-semibold text-muted-foreground"
            >
              Custom URL handle
            </label>
            <input
              id="business-slug"
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
              placeholder="your-unique-handle"
              className="w-full h-10 px-3 rounded-input border border-border bg-surface text-xs font-mono text-primary"
            />
          </div>
        )}

        {/* Business Phone (Optional) */}
        <div className="space-y-2">
          <label htmlFor="business-phone" className="block text-xs font-bold text-primary">
            Business phone number{' '}
            <span className="text-muted-foreground font-normal">(optional)</span>
          </label>
          <div className="relative">
            <Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <input
              id="business-phone"
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="+1 (555) 234-5678"
              className="w-full h-12 pl-12 pr-4 rounded-input border border-border bg-surface text-base text-primary placeholder:text-muted-foreground shadow-sm transition-[border-color,box-shadow] duration-150 ease-out"
            />
          </div>
        </div>
      </div>

      {/* Continue Action (No separator line) */}
      <div className="pt-6 flex items-center justify-end">
        <Button
          type="submit"
          size="lg"
          disabled={!name.trim()}
          className="h-12 px-8 text-sm font-semibold gap-2 rounded-btn shadow-sm"
        >
          <span>Continue</span>
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </form>
  );
}
